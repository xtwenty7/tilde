//  The still underneath.
//
//  While you swipe between desktops, in the little previews at the top, and on the lock screen, macOS doesn't show an app's
//  windows. It shows its own wallpaper. So tilde gives macOS a still of whatever you hang, on every desktop, writes down what
//  was there before, and puts that back when you take it down or quit.
//
//  It never opens your old picture. It only notes what macOS says about it (its path and how it fits the screen), and the note stays on this Mac.

import AppKit
import AVFoundation
import ColorSync

/// Setting the wallpaper is a public feature, but only for the desktop you're looking at. macOS has calls for the others too, just not
/// documented ones. So this looks them up by name, and if they've gone, each desktop gets its still when you visit it instead.
private struct Backstage {
    typealias Me = @convention(c) () -> Int32
    typealias Spaces = @convention(c) (Int32) -> Unmanaged<CFArray>?
    typealias Read = @convention(c) (UInt32, Int32, CFString) -> Unmanaged<CFDictionary>?
    typealias Write = @convention(c) (UInt32, CFDictionary, Int32, Int32, CFString) -> Void
    let me: Me, spaces: Spaces, read: Read, write: Write

    init?() {
        let system = "/System/Library/Frameworks/", graphics = dlopen(system + "CoreGraphics.framework/CoreGraphics", RTLD_LAZY)
        let pictures = dlopen(system + "ApplicationServices.framework/Frameworks/HIServices.framework/HIServices", RTLD_LAZY)
        guard graphics != nil, pictures != nil, let a = dlsym(graphics, "_CGSDefaultConnection"), let b = dlsym(graphics, "CGSCopyManagedDisplaySpaces"),
              let c = dlsym(pictures, "DesktopPictureCopyDisplayForSpace"), let d = dlsym(pictures, "DesktopPictureSetDisplayForSpace") else { return nil }
        (me, spaces, read, write) = (unsafeBitCast(a, to: Me.self), unsafeBitCast(b, to: Spaces.self), unsafeBitCast(c, to: Read.self), unsafeBitCast(d, to: Write.self))
    }
}

@MainActor
final class Still {
    private struct Desktop { let screen: UInt32, space: String, key: String, here: Bool }
    /// What macOS had there before. `was` is its own record, and `stand` is the picture it offers when that record is a moving wallpaper.
    private struct Note: Codable { var was: Data?, stand: String }

    private let backstage = Backstage(), memory = UserDefaults.standard
    private var picture: URL?, turn = 0, busy = false
    private var notes: [String: Note] {
        get { memory.data(forKey: "before").flatMap { try? JSONDecoder().decode([String: Note].self, from: $0) } ?? [:] }
        set { newValue.isEmpty ? memory.removeObject(forKey: "before") : memory.set(try? JSONEncoder().encode(newValue), forKey: "before") }
    }

    // MARK: what macOS has now

    private static func number(_ screen: NSScreen) -> UInt32? { (screen.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber)?.uint32Value }
    private static func name(_ screen: UInt32) -> String { CGDisplayCreateUUIDFromDisplayID(screen).map { CFUUIDCreateString(nil, $0.takeRetainedValue()) as String } ?? "\(screen)" }

    /// Every ordinary desktop on every screen. A full screen app has a space of its own, but no wallpaper to change.
    private func desktops() -> [Desktop] {
        guard let backstage, let groups = backstage.spaces(backstage.me())?.takeRetainedValue() as? [[String: Any]] else { return [] }
        let screens = NSScreen.screens.compactMap(Still.number)
        var all: [Desktop] = []
        for group in groups {
            let owner = group["Display Identifier"] as? String ?? "Main", current = (group["Current Space"] as? [String: Any])?["uuid"] as? String
            for screen in screens where owner == "Main" || Still.name(screen).caseInsensitiveCompare(owner) == .orderedSame {
                for space in group["Spaces"] as? [[String: Any]] ?? [] where (space["type"] as? NSNumber)?.intValue == 0 {
                    guard let id = space["uuid"] as? String else { continue }
                    all.append(Desktop(screen: screen, space: id, key: Still.name(screen) + "/" + id, here: id == current))
                }
            }
        }
        return all
    }
    private func record(_ desktop: Desktop) -> [String: Any] { backstage?.read(desktop.screen, 0, desktop.space as CFString)?.takeRetainedValue() as? [String: Any] ?? [:] }
    private func file(_ desktop: Desktop) -> String { ((record(desktop)["ImageFilePath"] as? String ?? "") as NSString).lastPathComponent }
    private func screen(_ id: UInt32) -> NSScreen? { NSScreen.screens.first { Still.number($0) == id } }
    private func shown(_ screen: NSScreen) -> URL? { NSWorkspace.shared.desktopImageURL(for: screen) }
    private func ours(_ url: URL?) -> Bool { url?.lastPathComponent.hasPrefix(Store.mark) == true }

    // MARK: changing it

    /// Puts the still on every desktop. `fresh` is when you've just picked something. Otherwise a desktop whose wallpaper you've changed yourself is left alone.
    @discardableResult func put(_ picture: URL, fresh: Bool) async -> Bool {
        turn += 1
        busy = true
        self.picture = picture
        let mine = turn, name = picture.lastPathComponent
        let todo = desktops().filter { desktop in
            let now = file(desktop)
            return now != name && (fresh || now.hasPrefix(Store.mark) || notes[desktop.key] == nil)
        }
        defer { if mine == turn { busy = false } }
        if backstage == nil || desktops().isEmpty { return visit(picture) }
        for desktop in todo where !file(desktop).hasPrefix(Store.mark) {
            let was = record(desktop), stand = screen(desktop.screen).flatMap(shown)
            notes[desktop.key] = Note(was: was["ImageFilePath"] == nil ? nil : try? PropertyListSerialization.data(fromPropertyList: was, format: .binary, options: 0), stand: ours(stand) ? "" : stand?.path ?? "")
        }
        for desktop in todo where desktop.here { if let screen = screen(desktop.screen) { set(picture, screen) } }     // the documented way, where there is one
        await wait(0.35)
        let missed = await write(todo, until: { $0 == name }, while: { mine == self.turn }) { _ in ["ImageFilePath": picture.path, "Placement": "Crop", "BackgroundColor": [0, 0, 0]] }
        if mine == turn { for desktop in missed { notes[desktop.key] = nil } }                                          // it never took, so there's nothing to put back
        if missed.isEmpty, mine == turn { Store.tidy(keep: name) }
        return missed.isEmpty
    }

    /// Puts back what was there before. False if one of them was a moving wallpaper: an app can only put back pictures.
    func putBack() async -> Bool {
        turn += 1
        picture = nil
        if busy { busy = false; await wait(0.5) }                            // one was on its way up, so let it land first
        let mine = turn, before = notes, todo = desktops().filter { file($0).hasPrefix(Store.mark) && before[$0.key] != nil }
        var exact = true
        for desktop in todo where before[desktop.key]?.was == nil { exact = false }
        _ = await write(todo, until: { !$0.hasPrefix(Store.mark) }, while: { mine == self.turn }) { desktop in
            let note = before[desktop.key]
            if let data = note?.was, let was = (try? PropertyListSerialization.propertyList(from: data, format: nil)) as? [String: Any] { return was }
            return ["ImageFilePath": note?.stand ?? "", "Placement": "Crop", "BackgroundColor": [0, 0, 0]]
        }
        guard mine == turn else { return exact }
        for (key, note) in before where key.hasPrefix("visit/") && !note.stand.isEmpty {                                // the desktops that got theirs on a visit
            for screen in NSScreen.screens where ours(shown(screen)) && key == "visit/" + Still.name(Still.number(screen) ?? 0) { set(URL(fileURLWithPath: note.stand), screen) }
        }
        let left = Set(desktops().filter { file($0).hasPrefix(Store.mark) }.map(\.key)), known = Set(desktops().map(\.key))
        notes = before.filter { left.contains($0.key) || (!known.contains($0.key) && !$0.key.hasPrefix("visit/")) }     // keep the note for a screen that's unplugged
        return exact
    }

    /// You've swiped somewhere, or plugged in a screen. A new desktop gets the still too, and one that missed being put back gets its turn.
    func arrived() async { if busy { return } else if let picture { await put(picture, fresh: false) } else if !notes.isEmpty { _ = await putBack() } }

    /// Without the undocumented calls: just the desktop you're on. The others get theirs when you visit.
    private func visit(_ picture: URL) -> Bool {
        for screen in NSScreen.screens where shown(screen)?.lastPathComponent != picture.lastPathComponent {
            let key = "visit/" + Still.name(Still.number(screen) ?? 0), now = shown(screen)
            if notes[key] == nil, !ours(now) { notes[key] = Note(was: nil, stand: now?.path ?? "") }
            set(picture, screen)
        }
        return false
    }
    private func set(_ picture: URL, _ screen: NSScreen) {
        try? NSWorkspace.shared.setDesktopImageURL(picture, for: screen, options: [.imageScaling: NSImageScaling.scaleProportionallyUpOrDown.rawValue, .allowClipping: true, .fillColor: NSColor.black])
    }
    /// macOS 26 and older want a path here without its first slash, and newer ones want it whole. Writes, waits, looks, and tries the other way if it has to.
    private func write(_ desktops: [Desktop], until done: (String) -> Bool, while going: () -> Bool, _ config: (Desktop) -> [String: Any]) async -> [Desktop] {
        guard let backstage else { return desktops }
        func path(_ desktop: Desktop) -> String { config(desktop)["ImageFilePath"] as? String ?? "" }
        let hopeless = desktops.filter { path($0).isEmpty }
        var left = desktops.filter { !path($0).isEmpty && !done(file($0)) }
        let whole = ProcessInfo.processInfo.isOperatingSystemAtLeast(OperatingSystemVersion(majorVersion: 27, minorVersion: 0, patchVersion: 0))
        for slash in [whole, !whole] where !left.isEmpty && going() {
            for desktop in left {
                var new = config(desktop)
                let full = Still.full(path(desktop))
                guard full.count > 1 else { continue }                       // never hand these calls an empty path. There's no telling what they'd do with it
                new["ImageFilePath"] = slash ? full : String(full.dropFirst())
                backstage.write(desktop.screen, new as CFDictionary, 0, 0, desktop.space as CFString)
            }
            for _ in 0..<8 where !left.isEmpty { await wait(0.1); left = left.filter { !done(file($0)) } }
        }
        return hopeless + left
    }
    private func wait(_ seconds: Double) async { try? await Task.sleep(nanoseconds: UInt64(seconds * 1_000_000_000)) }

    /// macOS writes the same path in several ways: as a file: address, from ~, from /~, or without its first slash. This gives the whole path every time.
    private static func full(_ path: String) -> String {
        if path.isEmpty { return "" }
        if path.hasPrefix("file:"), let url = URL(string: path) { return url.path }
        let short = path.hasPrefix("/~") ? String(path.dropFirst()) : path
        if short.hasPrefix("~/"), let home = getpwuid(getuid())?.pointee.pw_dir { return String(cString: home) + short.dropFirst() }  // the real home, not the sandbox's
        return short.hasPrefix("/") ? short : "/" + short
    }

    // MARK: looking around

    /// Another live wallpaper app with something up, for the report below. Apple's own don't count.
    static func rival() -> String? {
        let icons = Int(CGWindowLevelForKey(.desktopIconWindow)), me = ProcessInfo.processInfo.processIdentifier, wide = (NSScreen.screens.map(\.frame.width).min() ?? 0) * 0.9
        for window in CGWindowListCopyWindowInfo(.optionOnScreenOnly, kCGNullWindowID) as? [[String: Any]] ?? [] {
            guard let level = (window[kCGWindowLayer as String] as? NSNumber)?.intValue, level < icons,
                  let owner = (window[kCGWindowOwnerPID as String] as? NSNumber)?.int32Value, owner != me,
                  let box = window[kCGWindowBounds as String] as? [String: Any], let width = (box["Width"] as? NSNumber)?.doubleValue, width >= wide,
                  let app = NSRunningApplication(processIdentifier: owner), let id = app.bundleIdentifier, !id.hasPrefix("com.apple."), id != Bundle.main.bundleIdentifier else { continue }
            return app.localizedName?.lowercased()
        }
        return nil
    }

    /// `Tilde --desktops`: what macOS has on each desktop, for when something looks wrong. It says whether a picture is tilde's, and never names yours.
    func report() {
        print("undocumented calls: \(backstage == nil ? "missing" : "found")   desktops: \(desktops().count)   notes: \(notes.count)")
        for (index, desktop) in desktops().enumerated() {
            let now = file(desktop), kind = now.hasPrefix(Store.mark) ? now : now.isEmpty ? "a moving wallpaper, or macOS's own" : "a picture of yours (.\((now as NSString).pathExtension))"
            print("desktop \(index + 1)\(desktop.here ? " (this one)" : ""): \(kind)")
        }
        for screen in NSScreen.screens { print("the documented call says: \(ours(shown(screen)) ? shown(screen)?.lastPathComponent ?? "" : "not tilde's")") }
        print("another live wallpaper app: \(Still.rival() ?? "none")")
    }
}

// MARK: - Making one

extension Store {
    static let mark = "tilde-still-"                                         // how tilde knows its own pictures

    /// The first frame, full size. For the eight it's the first frame of the film made for the lock screen, because that's where the still is on show longest,
    /// and nothing in that one hangs in the air. The name says which film it came from, because macOS doesn't look twice at a name it knows.
    static func still(_ film: URL, _ slug: String) async -> URL? {
        let facts = try? film.resourceValues(forKeys: [.contentModificationDateKey, .fileSizeKey])
        let yours = "\(Int(facts?.contentModificationDate?.timeIntervalSince1970 ?? 0))-\(facts?.fileSize ?? 0)"
        let place = folder.appendingPathComponent(mark + slug + "-" + (pieces.first { $0.slug == slug }.map { String((film.lastPathComponent == "lock.mp4" ? $0.lock.sha256 : $0.sha256).prefix(10)) } ?? yours) + ".jpg")
        if FileManager.default.fileExists(atPath: place.path) { return place }
        let artist = AVAssetImageGenerator(asset: sealed(film))
        artist.appliesPreferredTrackTransform = true
        artist.maximumSize = CGSize(width: 7680, height: 7680)               // no screen needs more, and a huge one could eat the memory
        guard let shot = try? await artist.image(at: .zero).image,
              let jpg = NSBitmapImageRep(cgImage: shot).representation(using: .jpeg, properties: [.compressionFactor: 0.92]) else { return nil }
        do { try jpg.write(to: place, options: .atomic) } catch { return nil }
        return place
    }
    /// Stills nobody's using. Only once every desktop has the new one.
    static func tidy(keep name: String) {
        for old in (try? FileManager.default.contentsOfDirectory(atPath: folder.path)) ?? [] where old.hasPrefix(mark) && old != name { try? FileManager.default.removeItem(at: folder.appendingPathComponent(old)) }
    }
}
