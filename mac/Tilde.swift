//  tilde for mac
//  Lives in the menu bar and hangs a wallpaper made of letters behind your desktop icons.
//
//  What it's allowed to do is small on purpose. It runs in Apple's sandbox, it can't go online, and it can only read
//  a file you hand it. The eight wallpapers are inside the app, and it won't play one unless its SHA-256 fingerprint
//  matches the list. This file does the work. Still.swift matches macOS's own
//  wallpaper to it, Lock.swift keeps it moving on the lock screen, and Menu.swift draws what you see.

import AppKit
import AVFoundation
import Combine
import CryptoKit
import Darwin
import ServiceManagement
import SwiftUI
import UniformTypeIdentifiers

// MARK: - The eight, and your own

struct Print: Decodable, Sendable { let sha256: String, bytes: Int }
struct Piece: Decodable, Sendable { let slug: String, name: String, sha256: String, bytes: Int, lock: Print }

enum Trouble: LocalizedError {
    case damaged, notAVideo, tooBig, fell
    var errorDescription: String? {
        switch self {
        case .damaged: return "that wallpaper is damaged. install tilde again"
        case .notAVideo: return "tilde can't play that. use an mp4 or mov"
        case .tooBig: return "too big. keep it under 8192 pixels and 4 gb"
        case .fell: return "that one made tilde fall over. try another"
        }
    }
}

enum Store {
    static let yours = "yours"
    static let site = URL(string: "https://tilde-wallpapers.tilde-live.workers.dev/")!

    /// The eight, inside the app: shelf/<slug>/wallpaper.mp4, poster.jpg and icon.png, and a list with their fingerprints.
    static let shelf = (Bundle.main.resourceURL ?? Bundle.main.bundleURL).appendingPathComponent("shelf", isDirectory: true)
    static func part(_ slug: String, _ name: String) -> URL { shelf.appendingPathComponent(slug, isDirectory: true).appendingPathComponent(name) }
    static let pieces: [Piece] = {
        guard let data = try? Data(contentsOf: shelf.appendingPathComponent("list.json")) else { return [] }
        return (try? JSONDecoder().decode([Piece].self, from: data)) ?? []
    }()
    static func name(_ slug: String) -> String { slug == yours ? "your own" : pieces.first { $0.slug == slug }?.name ?? slug }

    /// Your own one, copied into tilde's folder so it still works after you tidy your downloads.
    static let folder: URL = {
        let place = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("Tilde", isDirectory: true)
        try? FileManager.default.createDirectory(at: place, withIntermediateDirectories: true)
        return place
    }()
    static let yourPoster = folder.appendingPathComponent("yours.jpg")
    static var yourFilm: URL? { ["yours.mp4", "yours.mov"].map { folder.appendingPathComponent($0) }.first { FileManager.default.fileExists(atPath: $0.path) } }

    static func fingerprint(_ url: URL) throws -> String {
        let file = try FileHandle(forReadingFrom: url)
        defer { try? file.close() }
        var sum = SHA256()
        while let part = try file.read(upToCount: 1 << 20), !part.isEmpty { sum.update(data: part) }
        return sum.finalize().map { String(format: "%02x", $0) }.joined()
    }
    /// True only for the exact file on the list. Size first, because it's free.
    static func genuine(_ url: URL, _ bytes: Int, _ sha256: String) -> Bool {
        guard let size = try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize, size == bytes else { return false }
        return (try? fingerprint(url)) == sha256
    }
    static func genuine(_ url: URL, _ piece: Piece) -> Bool { genuine(url, piece.bytes, piece.sha256) }

    /// The file to hang, checked. It runs away from the main thread, so the menu never stutters.
    static func find(_ slug: String) async throws -> URL {
        if slug == yours, let film = yourFilm { try await watchable(film); return film }       // looked at again every time, in case something has happened to it since
        guard let piece = pieces.first(where: { $0.slug == slug }) else { throw Trouble.damaged }
        let film = part(slug, "wallpaper.mp4")
        guard genuine(film, piece) else { throw Trouble.damaged }
        return film
    }
    /// The same wallpaper for the lock screen, where it keeps its pose. See Lock.swift. Yours hasn't got one, so it plays as it is.
    static func calm(_ slug: String) async -> URL? {
        guard slug != yours, let piece = pieces.first(where: { $0.slug == slug }) else { return nil }
        let film = part(slug, "lock.mp4")
        return genuine(film, piece.lock.bytes, piece.lock.sha256) ? film : nil
    }

    // MARK: a video from outside. This is the one thing tilde takes from strangers, so it goes through a narrow door

    /// Bigger than any screen, and small enough not to choke the Mac.
    static let widest: CGFloat = 8192, heaviest = 4 << 30
    static func fits(_ size: CGSize) -> Bool { [abs(size.width), abs(size.height)].allSatisfy { $0.isFinite && $0 >= 16 && $0 <= widest } }
    /// A video can ask to be turned or stretched on its way to the screen, so both sizes count.
    static func fits(_ size: CGSize, turned: CGAffineTransform) -> Bool { fits(size) && fits(CGRect(origin: .zero, size: size).applying(turned).size) }
    static func lasts(_ length: CMTime) -> Bool { length.isNumeric && length.seconds.isFinite && length.seconds > 0 }
    /// A film that isn't allowed to point at any other file or address. A .mov can, and the sandbox would stop it going online, but it shouldn't get to ask.
    static func sealed(_ film: URL) -> AVURLAsset { AVURLAsset(url: film, options: [AVURLAssetReferenceRestrictionsKey: AVAssetReferenceRestrictions.forbidAll.rawValue]) }
    /// An ordinary file of a sensible size. Not a link, a folder or an empty one.
    static func plain(_ url: URL) throws {
        guard url.isFileURL, let facts = try? url.resourceValues(forKeys: [.isRegularFileKey, .fileSizeKey]), facts.isRegularFile == true, let weight = facts.fileSize, weight > 0 else { throw Trouble.notAVideo }
        guard weight <= heaviest else { throw Trouble.tooBig }
    }
    /// Something macOS can play, that lasts, and where every picture in it fits. A file can hold several, and a giant can hide behind a small one.
    static func watchable(_ url: URL) async throws {
        try plain(url)
        let film = sealed(url)
        guard (try? await film.load(.isPlayable)) == true, let length = try? await film.load(.duration), lasts(length) else { throw Trouble.notAVideo }
        guard let tracks = try? await film.loadTracks(withMediaType: .video), !tracks.isEmpty, tracks.count <= 8 else { throw Trouble.notAVideo }
        for track in tracks {
            guard let size = try? await track.load(.naturalSize), let turned = try? await track.load(.preferredTransform) else { throw Trouble.notAVideo }
            guard fits(size, turned: turned) else { throw Trouble.tooBig }
        }
    }

    /// Copies one ordinary file, and never more than it said it held. The file is opened once and everything is asked of that,
    /// so another program can't pass one file while we look and a different one while we copy.
    static func copy(_ url: URL, to new: URL) throws {
        guard url.isFileURL else { throw Trouble.notAVideo }
        let from = Darwin.open(url.path, O_RDONLY | O_NOFOLLOW | O_NONBLOCK)     // not through a link, and not waiting on something that isn't a file
        guard from >= 0 else { throw Trouble.notAVideo }
        defer { Darwin.close(from) }
        var facts = stat()
        guard fstat(from, &facts) == 0, facts.st_mode & S_IFMT == S_IFREG, facts.st_size > 0 else { throw Trouble.notAVideo }
        guard facts.st_size <= Int64(heaviest) else { throw Trouble.tooBig }
        let to = Darwin.open(new.path, O_WRONLY | O_CREAT | O_EXCL, 0o600)
        guard to >= 0 else { throw POSIXError(POSIXErrorCode(rawValue: errno) ?? .EIO) }
        defer { Darwin.close(to) }
        var left = Int(facts.st_size), tray = [UInt8](repeating: 0, count: 1 << 22)
        while left > 0 {
            try Task.checkCancellation()
            let got = Darwin.read(from, &tray, min(left, tray.count))
            guard got > 0 else { throw Trouble.notAVideo }                   // it's shorter than it said
            var put = 0
            while put < got {
                let more = tray.withUnsafeBytes { Darwin.write(to, $0.baseAddress! + put, got - put) }
                guard more > 0 else { throw POSIXError(POSIXErrorCode(rawValue: errno) ?? .EIO) }
                put += more
            }
            left -= got
        }
    }

    static func adopt(_ url: URL) async throws -> URL {
        let allowed = url.startAccessingSecurityScopedResource()
        defer { if allowed { url.stopAccessingSecurityScopedResource() } }

        // Copy first and look second, so the file that was checked is the one that gets played, whatever happens to the original.
        // Each copy has its own name, so two in a row can't get mixed up. Swap last, so a full disk can't lose the one you had
        let files = FileManager.default, tail = url.pathExtension.lowercased() == "mov" ? "mov" : "mp4"
        let new = folder.appendingPathComponent("new-" + UUID().uuidString + "." + tail), home = folder.appendingPathComponent("yours." + tail)
        do {
            try copy(url, to: new)
            try await watchable(new)
            try Task.checkCancellation()                                     // you've picked something else meanwhile
        } catch { try? files.removeItem(at: new); throw error }
        forget()
        try files.moveItem(at: new, to: home)

        let artist = AVAssetImageGenerator(asset: sealed(home))
        artist.appliesPreferredTrackTransform = true
        artist.maximumSize = CGSize(width: 1100, height: 1100)
        if let shot = try? await artist.image(at: .zero).image, let jpg = NSBitmapImageRep(cgImage: shot).representation(using: .jpeg, properties: [.compressionFactor: 0.85]) { try? jpg.write(to: yourPoster) }
        return home
    }

    /// Throws away tilde's copy of your own one. The one you gave it isn't touched.
    static func forget() { for old in ["yours.mp4", "yours.mov", "yours.jpg"] { try? FileManager.default.removeItem(at: folder.appendingPathComponent(old)) } }

    /// The Applications folder itself, or the one in your own home. A folder somewhere else with the same name doesn't count.
    static func settled(_ path: String) -> Bool {
        if path.hasPrefix("/Applications/") { return true }
        guard let home = getpwuid(getuid())?.pointee.pw_dir else { return false }                                       // the real home, not the sandbox's
        return path.hasPrefix(String(cString: home) + "/Applications/")
    }

    /// Version 0.1 downloaded its wallpapers. They're inside the app now, so the old copies can go.
    /// So can a copy that was left half done.
    static func sweep() {
        for piece in pieces { try? FileManager.default.removeItem(at: folder.appendingPathComponent(piece.slug + ".mp4")) }
        for old in (try? FileManager.default.contentsOfDirectory(atPath: folder.path)) ?? [] where old.hasPrefix("new-") || old.hasPrefix("new.") { try? FileManager.default.removeItem(at: folder.appendingPathComponent(old)) }
    }

    /// `Tilde --check`: every part is here, every wallpaper is genuine, a damaged one is refused, and so are files that only look like videos.
    static func check() -> Bool {
        var fine = true
        func say(_ ok: Bool, _ what: String) { print((ok ? "ok    " : "FAIL  ") + what); fine = fine && ok }
        say(pieces.count == 8, "the shelf has 8 wallpapers (\(pieces.count))")
        for piece in pieces {
            let whole = ["poster.jpg", "icon.png"].allSatisfy { FileManager.default.fileExists(atPath: part(piece.slug, $0).path) } && NSImage(contentsOf: part(piece.slug, "icon.png")) != nil
            say(whole && genuine(part(piece.slug, "wallpaper.mp4"), piece) && genuine(part(piece.slug, "lock.mp4"), piece.lock.bytes, piece.lock.sha256), "\(piece.name) is complete and matches its fingerprints")
        }
        if let piece = pieces.min(by: { $0.bytes < $1.bytes }), var data = try? Data(contentsOf: part(piece.slug, "wallpaper.mp4")), !data.isEmpty {
            let bad = folder.appendingPathComponent("check.tmp")
            defer { try? FileManager.default.removeItem(at: bad) }
            data[data.count / 2] ^= 1
            say((try? data.write(to: bad)) != nil && !genuine(bad, piece), "the same file with one bit changed is refused")
        } else { say(false, "couldn't make a damaged copy to test with") }
        for (ok, what) in door() { say(ok, what) }
        say(Lock.polite(), "on the lock screen, nothing covers the clock or the password")
        for font in Look.fonts { say(NSFont(name: font, size: 12) != nil, "font \(font)") }
        return fine
    }
    private final class Slate: @unchecked Sendable { var said: [(Bool, String)]? }
    /// Knocks on that narrow door with things that shouldn't get in, and one that should.
    private static func door() -> [(Bool, String)] {
        let files = FileManager.default, place = folder.appendingPathComponent("check", isDirectory: true), slate = Slate()
        try? files.removeItem(at: place)
        try? files.createDirectory(at: place, withIntermediateDirectories: true)
        defer { try? files.removeItem(at: place) }
        func at(_ name: String) -> URL { place.appendingPathComponent(name) }
        guard let piece = pieces.min(by: { $0.bytes < $1.bytes }), let real = try? Data(contentsOf: part(piece.slug, "wallpaper.mp4")) else { return [(false, "couldn't make files to knock with")] }
        let junk: [UInt8] = (0..<60_000).map { (n: Int) -> UInt8 in UInt8(truncatingIfNeeded: (n * 197) + (n >> 7)) }
        var noise = Data(real.prefix(32))
        noise.append(contentsOf: junk)
        let made: [(String, Data)] = [("real.mp4", real), ("empty.mp4", Data()), ("cut.mp4", Data(real.prefix(2048))), ("noise.mp4", noise), ("words.mp4", Data("#EXTM3U\n#EXTINF:10,\nhttp://127.0.0.1:9/one.ts\n#EXT-X-ENDLIST\n".utf8))]
        for (name, data) in made where (try? data.write(to: at(name))) == nil { return [(false, "couldn't write \(name)")] }
        try? files.createSymbolicLink(at: at("link.mp4"), withDestinationURL: at("real.mp4"))
        try? files.createDirectory(at: at("folder.mp4"), withIntermediateDirectories: true)
        let knocks: [(String, Bool, String)] = [("real.mp4", true, "a real video is let in"), ("empty.mp4", false, "an empty file is refused"), ("cut.mp4", false, "a video cut short is refused"),
            ("noise.mp4", false, "noise that starts like a video is refused"), ("words.mp4", false, "a playlist dressed as a video is refused"), ("link.mp4", false, "a link to a video is refused"), ("folder.mp4", false, "a folder with a video's name is refused")]
        let links = knocks.map { (at($0.0), $0.1, $0.2) }
        /* the copying, on its own */
        func copied(_ name: String) -> Data? { let new = at("copy of " + name); return (try? Store.copy(at(name), to: new)) == nil ? nil : try? Data(contentsOf: new) }
        let copies = copied("real.mp4") == real && copied("link.mp4") == nil && copied("folder.mp4") == nil && copied("empty.mp4") == nil
        let double = CGAffineTransform(scaleX: 4, y: 4), sideways = CGAffineTransform(rotationAngle: .pi / 2), screen = CGSize(width: 3456, height: 2234)
        let turns = fits(screen, turned: .identity) && fits(screen, turned: sideways) && !fits(screen, turned: double) && !fits(screen, turned: CGAffineTransform(scaleX: 0, y: 0))
        let lengths = lasts(CMTime(value: 1, timescale: 24)) && !lasts(.zero) && !lasts(.indefinite) && !lasts(.positiveInfinity) && !lasts(.invalid)
        let homes = settled("/Applications/tilde.app") && !settled("/tmp/Applications/tilde.app") && !settled("/Volumes/tilde/Applications/tilde.app")
        let bell = DispatchSemaphore(value: 0)
        Task.detached {
            var said: [(Bool, String)] = []
            for (url, welcome, what) in links {
                let gotIn: Bool
                do { try await Store.watchable(url); gotIn = true } catch { gotIn = false }
                said.append((gotIn == welcome, what))
            }
            slate.said = said
            bell.signal()
        }
        let late = Date().addingTimeInterval(60)
        var rang = false
        while !rang, Date() < late { RunLoop.main.run(until: Date().addingTimeInterval(0.02)); rang = bell.wait(timeout: .now() + 0.03) == .success }
        let sizes = fits(CGSize(width: 3456, height: 2234)) && fits(CGSize(width: -1080, height: 1920)) && !fits(CGSize(width: 20000, height: 100)) && !fits(.zero) && !fits(CGSize(width: CGFloat.nan, height: 900))
        let answers: [(Bool, String)] = rang ? slate.said ?? [] : [(false, "the door didn't answer in a minute")]
        let rest: [(Bool, String)] = [(sizes, "sizes no screen has are refused"), (turns, "and so is a small one that asks to be stretched"), (lengths, "a video with no length is refused"),
            (copies, "a copy is the same to the last byte, and a link, a folder or an empty file isn't copied"), (homes, "only a real applications folder counts as one")]
        return answers + rest
    }
}

/// What happened lately, for when something looked wrong and nobody was watching. `Tilde --desktops` reads it out. Times only, no dates and no names, and it never leaves tilde's own settings.
enum Diary {
    static let wall = "wall notes", lock = "lock notes"
    static func read(_ book: String) -> [String] { UserDefaults.standard.stringArray(forKey: book) ?? [] }
    static func write(_ what: String, in book: String) {
        let clock = DateFormatter()
        clock.locale = Locale(identifier: "en_US_POSIX")
        clock.dateFormat = "HH:mm:ss"
        UserDefaults.standard.set(Array((read(book) + ["\(clock.string(from: Date()))  \(what)"]).suffix(24)), forKey: book)
    }
}

// MARK: - The wall: one window per screen, under the icons, with a pair of eyelids

final class Wall: NSWindow {
    static let solid: CGFloat = 0.995                                                // all the way can leave trails when you swipe back from a full screen app
    private let room = CALayer(), upper = CAShapeLayer(), lower = CAShapeLayer()
    private var player: AVQueuePlayer?, loop: AVPlayerLooper?, picture: AVPlayerLayer?, before: AVPlayerLayer?
    private(set) var moving = false                                                  // it should be. Whether it really is, only its `moment` can tell

    init(on place: NSScreen) {
        super.init(contentRect: place.frame, styleMask: .borderless, backing: .buffered, defer: false)
        level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) - 1)       // right behind the icons, in front of anyone else's
        collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]
        isReleasedWhenClosed = false
        ignoresMouseEvents = true
        hasShadow = false
        canHide = false
        animationBehavior = .none
        isOpaque = false                                                    // see-through until there's a picture, so the lids close over your old one
        alphaValue = Wall.solid
        backgroundColor = .clear
        let view = NSView(frame: NSRect(origin: .zero, size: place.frame.size))
        view.layer = room
        view.wantsLayer = true
        contentView = view
        setFrame(place.frame, display: true)
        room.frame = view.bounds
        for (lid, top) in [(upper, true), (lower, false)] {
            lid.path = Wall.lid(place.frame.size, top: top)
            lid.fillColor = NSColor.black.cgColor
            lid.contentsScale = place.backingScaleFactor
            lid.zPosition = 1
            room.addSublayer(lid)
        }
        lids(shut: false, over: 0)
    }
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
    override func constrainFrameRect(_ frameRect: NSRect, to screen: NSScreen?) -> NSRect { frameRect }

    /// An eyelid: a bit more than half the screen, with a curved edge, and wide enough to hide where the curve ends.
    private static func lid(_ size: CGSize, top: Bool) -> CGPath {
        let left = -0.1 * size.width, right = 1.1 * size.width, curve = 0.08 * size.height, way: CGFloat = top ? 1 : -1
        let edge = (top ? 0.44 : 0.56) * size.height, far = (top ? 1.2 : -0.2) * size.height, path = CGMutablePath()
        path.move(to: CGPoint(x: left, y: far))
        path.addLine(to: CGPoint(x: left, y: edge + way * curve))
        path.addQuadCurve(to: CGPoint(x: right, y: edge + way * curve), control: CGPoint(x: size.width / 2, y: edge - way * curve))
        path.addLine(to: CGPoint(x: right, y: far))
        path.closeSubpath()
        return path
    }
    func lids(shut: Bool, over seconds: Double) {
        let away = 0.6 * frame.height
        CATransaction.begin()
        CATransaction.setDisableActions(seconds == 0)
        CATransaction.setAnimationDuration(seconds)
        CATransaction.setAnimationTimingFunction(CAMediaTimingFunction(controlPoints: 0.5, 0, 0.3, 1))
        upper.transform = shut ? CATransform3DIdentity : CATransform3DMakeTranslation(0, away, 0)
        lower.transform = shut ? CATransform3DIdentity : CATransform3DMakeTranslation(0, -away, 0)
        CATransaction.commit()
    }

    /// The new picture goes in front of the old one, which stays until the new one has something to show.
    func play(_ film: URL) {
        let next = AVQueuePlayer()
        next.isMuted = true
        next.preventsDisplaySleepDuringVideoPlayback = false                // a wallpaper shouldn't keep the screen awake
        let layer = AVPlayerLayer(player: next)
        layer.videoGravity = .resizeAspectFill
        layer.frame = room.bounds
        player?.pause()
        /* one that never had anything to show isn't worth keeping, but the one behind it may be. With neither, you see macOS's still, which is the same picture */
        if ready { before?.removeFromSuperlayer(); before = picture } else { picture?.removeFromSuperlayer() }
        if before == nil { backgroundColor = .clear }
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        room.addSublayer(layer)
        CATransaction.commit()
        loop = AVPlayerLooper(player: next, templateItem: AVPlayerItem(asset: Store.sealed(film)))
        player = next
        picture = layer
    }
    var ready: Bool { picture?.isReadyForDisplay ?? true }
    func settleIn() { before?.removeFromSuperlayer(); before = nil; backgroundColor = .black }
    func move(_ on: Bool) { moving = on && player != nil; if on { player?.play() } else { player?.pause() } }
    /// How far into the film it is. Ask twice: if the answer is the same, it's standing still, whatever the player says.
    var moment: Double { let now = player?.currentTime().seconds ?? 0; return now.isFinite ? now : 0 }
    var failed: Bool { player?.status == .failed || loop?.status == .failed || player?.currentItem?.status == .failed }
    func empty() {
        moving = false
        backgroundColor = .clear
        loop?.disableLooping()
        player?.pause()
        player?.removeAllItems()
        for layer in [picture, before] { layer?.removeFromSuperlayer() }
        (player, loop, picture, before) = (nil, nil, nil, nil)
    }
    func takeDown() { empty(); orderOut(nil); close() }
}

// MARK: - Tilde itself

@MainActor
final class Tilde: NSObject, NSApplicationDelegate, ObservableObject {
    @Published private(set) var up: String?                                  // what's on the wall
    @Published private(set) var held = UserDefaults.standard.bool(forKey: "held")
    @Published private(set) var resting = false                              // Low Power Mode is on, so nothing moves
    @Published private(set) var login = false
    @Published private(set) var forgot = false                               // you had that switched on, and your mac has switched it off since
    @Published private(set) var locks = Lock.offered && UserDefaults.standard.bool(forKey: "locks")     // moving on the lock screen too
    @Published private(set) var poster: NSImage?                             // a still of your own one, once there is one
    @Published private(set) var trouble: String?
    @Published private(set) var open = false
    @Published var look: String?                                             // what you're pointing at
    @Published var catching = false                                          // a video is being held over the menu
    let settled = Store.settled(Bundle.main.bundlePath)                   // opening at login only works from there

    private let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
    private let memory = UserDefaults.standard, still = Still(), lock = Lock()
    private var walls: [Wall] = []
    private var film: URL?, calm: URL?                                    // what's on the wall, and the same for the lock screen
    private var job: Task<Void, Never>?, caution: Task<Void, Never>?, changing: Task<Void, Never>?, asked: Task<Void, Never>?, doctor: Task<Void, Never>?, rounds: Task<Void, Never>?
    private var asleep = false, fell = false, tired = false, saving = false, away: Date?, shifted = Date.distantPast
    private var outside: Any?
    private var closed = Date.distantPast
    private lazy var panel: Panel = makePanel()

    /// Did it go down last time, while putting something up? Then don't walk into the same wall again.
    func applicationWillFinishLaunching(_ note: Notification) {
        Store.sweep()
        count()
        if memory.bool(forKey: "locking") { for key in ["locking", "locks"] { memory.removeObject(forKey: key) }; locks = false }     // the lock screen did it, so that's off until you switch it on again
        memory.removeObject(forKey: "peeking")                              // the menu played films until 1.7
        guard memory.bool(forKey: "trying") else { return }
        fell = true
        if memory.string(forKey: "hung") == Store.yours { Store.forget() }     // or one click would put it up, and down it goes again
        for key in ["trying", "hung"] { memory.removeObject(forKey: key) }
    }
    /// The notes above only cover the first few seconds. This one is for a crash that comes later, after every sign in, from something tilde can't name.
    /// Every start is counted, and forgotten once tilde has been up for ten minutes or is closed the normal way. After three in a row that ended badly, nothing goes up by itself.
    /// A video of yours is left alone: it may not be what did it.
    private func count() {
        let falls = memory.integer(forKey: "falls"), known = memory.bool(forKey: "trying") || memory.bool(forKey: "locking")
        memory.set(known ? 1 : falls + 1, forKey: "falls")
        Task { @MainActor in
            try? await Task.sleep(for: .seconds(600))
            self.memory.removeObject(forKey: "falls")
        }
        guard !known, falls > 2 else { return }
        for key in ["hung", "locks", "falls"] { memory.removeObject(forKey: key) }
        (locks, fell, tired) = (false, true, true)
        Diary.write("fell over \(falls) times in a row. nothing goes up by itself", in: Diary.wall)
    }
    func applicationWillTerminate(_ note: Notification) { for key in ["trying", "locking", "falls"] { memory.removeObject(forKey: key) } }
    func applicationDidFinishLaunching(_ note: Notification) {
        if let button = item.button {
            button.image = Look.mark
            button.toolTip = "tilde"
            button.setAccessibilityLabel("tilde")
            button.target = self
            button.action = #selector(tap)
            let door = Door(frame: button.bounds)                            // lets you drop a video straight on the ~
            door.tilde = self
            door.autoresizingMask = [.width, .height]
            button.addSubview(door)
        }
        let here = NotificationCenter.default, system = NSWorkspace.shared.notificationCenter
        here.addObserver(self, selector: #selector(screensChanged), name: NSApplication.didChangeScreenParametersNotification, object: nil)
        /* that one comes once a screen has changed. This one comes just before, which leaves time to get out of the way */
        CGDisplayRegisterReconfigurationCallback({ _, what, me in
            guard what.contains(.beginConfigurationFlag), let me else { return }
            let tilde = Unmanaged<Tilde>.fromOpaque(me).takeUnretainedValue()
            if Thread.isMainThread { MainActor.assumeIsolated { tilde.screensWillChange() } } else { Task { @MainActor in tilde.screensWillChange() } }
        }, Unmanaged.passUnretained(self).toOpaque())
        here.addObserver(self, selector: #selector(settle), name: NSWindow.didChangeOcclusionStateNotification, object: nil)
        here.addObserver(self, selector: #selector(powerChanged), name: Notification.Name.NSProcessInfoPowerStateDidChange, object: nil)
        system.addObserver(self, selector: #selector(arrived), name: NSWorkspace.activeSpaceDidChangeNotification, object: nil)
        for name in [NSWorkspace.screensDidSleepNotification, NSWorkspace.sessionDidResignActiveNotification] { system.addObserver(self, selector: #selector(dozed), name: name, object: nil) }
        for name in [NSWorkspace.screensDidWakeNotification, NSWorkspace.sessionDidBecomeActiveNotification] { system.addObserver(self, selector: #selector(woke), name: name, object: nil) }

        /* the Mac itself, which isn't quite the same as its screen */
        system.addObserver(self, selector: #selector(left), name: NSWorkspace.willSleepNotification, object: nil)
        system.addObserver(self, selector: #selector(cameBack), name: NSWorkspace.didWakeNotification, object: nil)

        /* someone else is signing in, or you're back from that. Nothing of yours stays up while it's their turn */
        system.addObserver(self, selector: #selector(steppedOut), name: NSWorkspace.sessionDidResignActiveNotification, object: nil)
        system.addObserver(self, selector: #selector(steppedIn), name: NSWorkspace.sessionDidBecomeActiveNotification, object: nil)
        /* macOS tells everyone when the screen is locked. Straight away, please: otherwise it waits until tilde is the app in front, which is never */
        /* a screen saver counts as locked, so without the last two the wallpaper would lie on top of it */
        for (name, what) in [("com.apple.screenIsLocked", #selector(locked)), ("com.apple.screenIsUnlocked", #selector(unlocked)),
                             ("com.apple.screensaver.didstart", #selector(saverStarted)), ("com.apple.screensaver.didstop", #selector(saverStopped))] {
            DistributedNotificationCenter.default().addObserver(self, selector: what, name: Notification.Name(name), object: nil, suspensionBehavior: .deliverImmediately)
        }
        if locks, !lock.prepare() { locks = false }
        lock.careful = { [weak self] in self?.careful() }
        checkLogin()
        let age = Int(ProcessInfo.processInfo.systemUptime)
        Diary.write(age < 900 ? "opened, \(age) seconds after your mac started" : "opened", in: Diary.wall)

        if Store.yourFilm != nil { poster = NSImage(contentsOf: Store.yourPoster) ?? Look.mark }
        if job != nil { return }                                             // it was opened with a video, which is already on its way
        if fell {
            Task { @MainActor in
                try? await Task.sleep(nanoseconds: 400_000_000)
                self.trouble = self.tired ? "tilde kept falling over. pick one again" : Trouble.fell.errorDescription
                self.openMenu(keep: true)
            }
            return
        }
        let known = Set(Store.pieces.map(\.slug) + (Store.yourFilm == nil ? [] : [Store.yours]))
        let last = memory.string(forKey: "hung")
        if let last, known.contains(last) { hang(last, again: true) } else if last != nil, let first = Store.pieces.first {
            hang(first.slug)                                                 // the eight change now and then. What you had up isn't one of them any more, so here's a new one
        } else {
            Task { @MainActor in                                             // first time: show the menu, so it's clear where it lives
                try? await Task.sleep(nanoseconds: 400_000_000)
                self.openMenu()
            }
        }
    }
    // Opening a video with tilde hangs it, and opening the app again opens the menu
    func application(_ application: NSApplication, open urls: [URL]) { if let first = urls.first { hangYours(first) } }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool { openMenu(); return false }

    // MARK: hanging

    /// `again` is for when tilde opens and puts up what you had: it stays held if it was held, and macOS's wallpaper is only touched where it has to be.
    func hang(_ slug: String, again: Bool = false) { bring(slug, again) { try await Store.find(slug) } }
    func hangYours(_ url: URL) { bring(Store.yours, false) { try await Store.adopt(url) } }

    private func bring(_ slug: String, _ again: Bool, _ find: @escaping @Sendable () async throws -> URL) {
        job?.cancel()
        trouble = nil
        job = Task { [weak self] in
            do {
                let found = try await find(), calm = await Store.calm(slug)
                guard let self, !Task.isCancelled else { return }
                if slug == Store.yours { self.poster = NSImage(contentsOf: Store.yourPoster) ?? Look.mark }
                self.film = found
                self.calm = calm
                self.up = slug
                self.memory.set(slug, forKey: "hung")
                self.memory.set(true, forKey: "trying")                      // taken away once it has been up for a moment
                if !again { self.hold(false) }
                await self.blink { self.walls.forEach { $0.play(found) } }
                if let under = await Store.still(found, slug), !Task.isCancelled { await self.still.put(under, fresh: !again) }
                try? await Task.sleep(nanoseconds: 3_000_000_000)
                if !Task.isCancelled { self.memory.removeObject(forKey: "trying"); if again { self.report("put up what you had", after: 0) } }
            } catch {
                guard let self, !Task.isCancelled else { return }
                self.trouble = error.localizedDescription.lowercased()
                if !self.open { self.openMenu(keep: true) }
            }
        }
    }
    func takeDown() {
        job?.cancel()
        (up, look, film, calm, trouble) = (nil, nil, nil, nil, nil)
        for key in ["trying", "hung"] { memory.removeObject(forKey: key) }
        hold(false)
        job = Task { [weak self] in
            guard let self else { return }
            await self.blink {                                               // your old wallpaper goes back while the eyes are shut
                self.walls.forEach { $0.empty() }
                if await !self.still.putBack() { self.trouble = "pick your old one again in settings" }
            }
            try? await Task.sleep(nanoseconds: 300_000_000)
            guard !Task.isCancelled else { return }
            self.walls.forEach { $0.takeDown() }
            self.walls = []
        }
    }

    /// Eyes shut, change what's there, eyes open once it has something to show. With Reduce Motion on, it just changes.
    private func blink(_ change: () async -> Void) async {
        fit()
        let eyes = !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion
        if eyes {
            walls.forEach { $0.lids(shut: true, over: 0.13) }
            try? await Task.sleep(nanoseconds: 150_000_000)
            if Task.isCancelled { return }                                   // something newer is coming, and it will open them
        }
        await change()
        settle()
        for _ in 0..<60 where !walls.allSatisfy({ $0.ready }) { try? await Task.sleep(nanoseconds: 25_000_000) }
        if Task.isCancelled { return }
        if film != nil { walls.forEach { $0.settleIn() } }
        if eyes { walls.forEach { $0.lids(shut: false, over: 0.26) } }
    }

    /// One wall per screen. Does nothing if they already match.
    private func fit() {
        let screens = NSScreen.screens
        if screens.isEmpty { return }                                        // the lid is shut. Keep what's up until there's somewhere to hang it again
        if walls.map({ $0.frame }) == screens.map({ $0.frame }) { walls.forEach { $0.alphaValue = Wall.solid }; return }
        Diary.write("had \(walls.count) of \(screens.count) screens right. new walls", in: Diary.wall)
        walls.forEach { $0.takeDown() }
        walls = screens.map { screen in let wall = Wall(on: screen); wall.orderFrontRegardless(); return wall }
    }
    @objc private func arrived() { Task { @MainActor in await self.still.arrived() } }
    /// A wallpaper cut for the old screen would show as a copy in the wrong place, and at the wrong size, until it's cut again. So it's out of sight before the change.
    /// What you see meanwhile is macOS's own still, which is the same picture.
    private func screensWillChange() {
        lock.drop("a screen is about to change. down")
        shifted = Date()
        asked?.cancel()
        walls.forEach { $0.alphaValue = 0 }
        changing?.cancel()
        changing = Task { @MainActor in
            try? await Task.sleep(nanoseconds: 3_000_000_000)                // a slow monitor needs a while
            if !Task.isCancelled { self.screensChanged() }                   // in case nothing changed after all, and macOS never says so
        }
    }
    @objc private func screensChanged() {
        if Lock.locked, !lock.fits { lock.drop("a screen changed. down"); light(after: 1.5) }   // first of all: nothing cut for the old screen may lie over the password on the new one
        putRight()
    }
    /// A wall on every screen, the right size, in view, and moving if it should be.
    private func putRight() {
        if NSScreen.screens.isEmpty { return }
        if film != nil, walls.contains(where: { $0.alphaValue == 0 }) { Diary.write("out of sight for a change of screen. back in view", in: Diary.wall) }
        arrived()
        let same = walls.map { $0.frame } == NSScreen.screens.map { $0.frame }
        guard same || film != nil else { return }                            // nothing's up. The next one cuts its own
        fit()
        if !same, let film { walls.forEach { $0.play(film) } }
        settle()
    }

    /// Nothing moves unless somebody could be looking: not when it's covered, asleep, held still, or the battery is being saved.
    @objc private func settle() {
        resting = ProcessInfo.processInfo.isLowPowerModeEnabled
        for wall in walls { wall.move(!held && !asleep && !resting && wall.occlusionState.contains(.visible)) }
        lock.move(!held && !asleep && !resting)                              // you can lock it, then pull the charger out
        if !walls.contains(where: { $0.moving }) { doctor?.cancel(); doctor = nil } else if doctor == nil { doctor = watchOver() }
    }

    /// Nobody tells an app that its film has stopped. macOS can throw away the part that decodes it, above all during a long sleep, and then the player says it's playing and stands still.
    /// So while a film should be moving, this looks whether it is: soon after it starts, and then twice a minute. If it isn't, it gets a new player, which is what picking another wallpaper did.
    private func watchOver() -> Task<Void, Never> {
        Task { @MainActor [weak self] in
            var rest = 1.0, missed = 0
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(rest), tolerance: .seconds(rest / 5))
                guard let self, !Task.isCancelled else { return }
                let looked = self.walls.map { ($0, $0.moment) }
                try? await Task.sleep(nanoseconds: 600_000_000)
                if Task.isCancelled { return }
                let stopped = looked.filter { $0.0.moving && ($0.0.failed || $0.0.moment == $0.1) }.map { $0.0 }
                if stopped.isEmpty {
                    if missed > 1 { Diary.write("moving again", in: Diary.wall) }
                    for wall in self.walls where wall.moving && wall.ready { wall.settleIn() }              // the old picture has done its job
                    rest = 30
                    missed = 0
                    continue
                }
                missed += 1
                if missed == 1, !stopped.contains(where: { $0.failed }) { rest = 2; continue }              // a big one can be slow to start, so look again first
                missed = max(missed, 2)
                let owned = stopped.contains(where: { $0.failed })
                if missed < 5 { Diary.write(owned ? "the player gave up. new player" : "it had stopped. new player", in: Diary.wall) }
                await self.renew(stopped)
                rest = min(120, 1.5 * pow(2, Double(min(missed, 7))))                                      // if that doesn't help, don't keep hammering
            }
        }
    }
    /// The same film with a new player. The old picture stays until the new one has something to show.
    private func renew(_ some: [Wall]) async {
        guard let film else { return }
        for wall in some { wall.play(film) }
        settle()
        for _ in 0..<80 where !some.allSatisfy({ $0.ready }) { try? await Task.sleep(nanoseconds: 25_000_000) }
        for wall in some where wall.ready { wall.settleIn() }
    }
    /// For the diary: is it moving, and if not, is that on purpose?
    private func report(_ what: String, after seconds: Double) {
        Task { @MainActor in
            try? await Task.sleep(for: .seconds(seconds))
            guard self.film != nil else { return }
            let looked = self.walls.map { ($0, $0.moment) }
            try? await Task.sleep(nanoseconds: 600_000_000)
            let each = looked.map { !$0.0.moving ? "covered" : $0.0.moment == $0.1 ? "stopped" : "moving" }
            let state = self.held ? "holding still" : self.resting ? "still, to save battery" : self.asleep ? "the screen is asleep" : each.isEmpty ? "no screen to hang it on" : each.joined(separator: " and ")
            Diary.write("\(what): \(state)", in: Diary.wall)
        }
    }
    /// macOS can send this one from a background thread, so hop to the main one first.
    @objc private nonisolated func powerChanged() { Task { @MainActor in self.settle() } }
    @objc private func dozed() { left(); asleep = true; settle() }
    @objc private func woke() { asleep = false; settle(); cameBack(); goRound() }
    @objc private func left() { if away == nil { away = Date() } }
    /// After a long sleep, don't trust the old players at all. Only once the screen is really on: macOS half wakes now and then in the dark, and a player made at that moment is no good.
    @objc private func cameBack() {
        guard let since = away, CGDisplayIsAsleep(CGMainDisplayID()) == 0 else { return }
        away = nil
        let nap = Date().timeIntervalSince(since)
        guard nap > 60, film != nil else { return }
        Diary.write("awake after \(Int(nap / 60)) min. new players", in: Diary.wall)
        Task { @MainActor in await self.renew(self.walls) }
    }

    /// Locked. The same rules as on the desktop: nothing moves if you're holding still, saving the battery, or have asked macOS for less motion.
    @objc private func locked() { light(after: 0.5) }
    private func light(after rest: Double) {
        asked?.cancel()
        guard locks else { return }
        asked = Task { @MainActor in
            /* any program on this Mac can say "the screen is locked", so nothing is made until macOS's own record says so too. That may be a moment behind the message */
            for _ in 0..<20 where !Lock.locked { try? await Task.sleep(nanoseconds: 50_000_000) }
            if Task.isCancelled { return }
            guard Lock.locked else { self.lock.note("told it was locked, but it isn't. did nothing"); return }
            guard self.locks, !self.saving, let film = self.calm ?? self.film, !self.held, !ProcessInfo.processInfo.isLowPowerModeEnabled, !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion else { return }
            self.lock.show(film, after: rest)
        }
    }
    /// If the lock screen brings tilde down, it should know next time.
    private func careful() {
        memory.set(true, forKey: "locking")
        caution?.cancel()                                                    // the last one mustn't clear the note this one has just made
        caution = Task { @MainActor in
            try? await Task.sleep(nanoseconds: 4_000_000_000)
            if !Task.isCancelled { self.memory.removeObject(forKey: "locking") }
        }
    }
    /// You're back, so go round once and see that everything is where it should be, whatever macOS did or didn't say while it slept.
    @objc private func unlocked() {
        over("unlocked. down")
        guard film != nil, Lock.yourTurn, CGDisplayIsAsleep(CGMainDisplayID()) == 0 else { return }
        asleep = false
        cameBack()
        goRound()
        report("you're back", after: 4)
    }
    /// Just after waking, macOS can still be sorting out its screens: one can be missing for a moment, or the word that it's back can get lost. So go round now, and a few times more until that has surely settled.
    private func goRound() {
        rounds?.cancel()
        rounds = Task { @MainActor in
            for rest in [0.0, 1.0, 2.0, 5.0] {
                try? await Task.sleep(for: .seconds(rest))
                if Task.isCancelled { return }
                guard self.film != nil, CGDisplayIsAsleep(CGMainDisplayID()) == 0 else { continue }
                if Date().timeIntervalSince(self.shifted) < 3 { continue }                 // a screen is changing right now, and it's out of sight on purpose
                self.putRight()
                for wall in self.walls where !wall.occlusionState.contains(.visible) { wall.orderFrontRegardless() }        // makes macOS look again at whether it can be seen
            }
        }
    }
    @objc private func saverStarted() {
        saving = true
        lock.drop("the screen saver started. down")
        asked?.cancel()
        if locks { lock.note("macOS says: a screen saver") }
    }
    @objc private func saverStopped() {
        saving = false
        if locks { lock.note("macOS says: no more screen saver") }
        if Lock.locked { locked() }
    }
    private func over(_ why: String) { saving = false; lock.drop(why); asked?.cancel(); caution?.cancel(); memory.removeObject(forKey: "locking") }
    @objc private func steppedOut() { over("someone else's turn. down") }
    @objc private func steppedIn() { if Lock.locked { locked() } }
    func onLock(_ on: Bool) {
        locks = on && lock.prepare()
        memory.set(locks, forKey: "locks")
        if on, !locks { trouble = "this mac doesn't let apps do that" }
    }

    func hold(_ still: Bool) { held = still; memory.set(still, forKey: "held"); settle() }
    func atLogin(_ on: Bool) {
        do { if on { try SMAppService.mainApp.register() } else { try SMAppService.mainApp.unregister() } } catch { trouble = "your mac said no. look in system settings, login items" }
        if !on { memory.removeObject(forKey: "wants login") }
        checkLogin()
        if on, SMAppService.mainApp.status == .requiresApproval { trouble = "allow tilde in system settings, login items" }
    }
    /// What macOS says, not what we once asked for. If it has changed its mind since, the menu says so, but it's never switched back on behind your back: it may have been you.
    private func checkLogin() {
        login = SMAppService.mainApp.status == .enabled
        if login { memory.set(true, forKey: "wants login") }
        forgot = !login && memory.bool(forKey: "wants login")
    }
    /// Your old wallpaper goes back first. When the Mac shuts down instead, the still stays, because tilde may be back in a minute.
    func quit() { closeMenu(); job?.cancel(); Task { @MainActor in _ = await self.still.putBack(); NSApp.terminate(nil) } }

    // MARK: the menu

    @objc func tap() { if open { closeMenu() } else if Date().timeIntervalSince(closed) > 0.25 { openMenu() } }

    func openMenu(keep: Bool = false) {
        guard let home = item.button?.window, let screen = home.screen ?? NSScreen.main else { return }
        if !keep { trouble = nil }
        look = nil
        checkLogin()
        resting = ProcessInfo.processInfo.isLowPowerModeEnabled
        let size = panel.frame.size, edge = screen.frame, air = Look.air                    // the window is bigger than the pane you see, by that much
        panel.setFrameOrigin(NSPoint(x: min(max(home.frame.midX - size.width / 2, edge.minX + 8 - air.leading), edge.maxX - size.width - 8 + air.trailing), y: home.frame.minY - size.height - 6 + air.top))
        panel.orderFrontRegardless()
        panel.makeKey()
        item.button?.highlight(true)
        open = true
        if outside == nil { outside = NSEvent.addGlobalMonitorForEvents(matching: [.leftMouseDown, .rightMouseDown]) { [weak self] _ in
            guard let self else { return }
            Task { @MainActor in self.closeMenu() }
        } }
    }
    func closeMenu() {
        guard open else { return }
        if let outside { NSEvent.removeMonitor(outside) }
        outside = nil
        (open, catching, look) = (false, false, nil)
        closed = Date()
        panel.orderOut(nil)
        item.button?.highlight(false)
    }
    private func makePanel() -> Panel {
        let host = Host(rootView: MenuView(tilde: self)), size = host.fittingSize
        let panel = Panel(contentRect: NSRect(origin: .zero, size: size), styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        panel.level = .popUpMenu
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]
        panel.appearance = NSAppearance(named: .darkAqua)
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false                                              // the menu draws its own, round one
        panel.hidesOnDeactivate = false
        panel.isReleasedWhenClosed = false
        panel.leave = { [weak self] in self?.closeMenu() }
        let zone = Dropzone(frame: NSRect(origin: .zero, size: size))
        zone.tilde = self
        host.frame = zone.bounds
        host.autoresizingMask = [.width, .height]
        zone.addSubview(host)
        panel.contentView = zone
        return panel
    }
    func choose() {
        closeMenu()
        let picker = NSOpenPanel()
        picker.allowedContentTypes = [.mpeg4Movie, .quickTimeMovie]
        picker.allowsMultipleSelection = false
        picker.prompt = "hang it"
        picker.message = "pick a video to hang on your wall"
        NSApp.activate(ignoringOtherApps: true)
        if picker.runModal() == .OK, let url = picker.url { hangYours(url) }
    }

    /// `Tilde --draw`: prints pictures of the menu, so its look can be checked without opening it.
    func draw() {
        panel.setFrameOrigin(NSPoint(x: -9000, y: -9000))
        panel.orderFrontRegardless()
        for state in ["empty", "up", "pointing", "yours"] {
            switch state {
            case "up": up = "last-light"
            case "pointing": look = "slow-ride"
            case "yours": (look, up, poster, held, trouble) = (nil, "tree-run", NSImage(contentsOf: Store.part("deep-pulse", "poster.jpg")), true, Trouble.notAVideo.errorDescription)
            default: up = nil
            }
            RunLoop.main.run(until: Date().addingTimeInterval(0.6))
            guard let view = panel.contentView, let shot = view.bitmapImageRepForCachingDisplay(in: view.bounds) else { continue }
            view.cacheDisplay(in: view.bounds, to: shot)
            if let png = shot.representation(using: .png, properties: [:]) { print("PICTURE \(state) \(png.base64EncodedString())") }
        }
    }
}

// MARK: - Windows that behave like a menu

final class Panel: NSPanel {
    var leave: (@MainActor () -> Void)?
    override var canBecomeKey: Bool { true }
    override func cancelOperation(_ sender: Any?) { leave?() }               // the esc key
    override func resignKey() { super.resignKey(); leave?() }
    /// A click on the shadow is a click outside the menu.
    override func sendEvent(_ event: NSEvent) {
        if event.type == .leftMouseDown || event.type == .rightMouseDown {
            let air = Look.air, p = event.locationInWindow
            if p.x < air.leading || p.x > frame.width - air.trailing || p.y < air.bottom || p.y > frame.height - air.top { leave?(); return }
        }
        super.sendEvent(event)
    }
}
/// The first click counts, even when another app is in front.
final class Host: NSHostingView<MenuView> { override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true } }

/// Takes a video dragged from anywhere.
class Dropzone: NSView {
    weak var tilde: Tilde?
    override init(frame: NSRect) { super.init(frame: frame); registerForDraggedTypes([.fileURL]) }
    required init?(coder: NSCoder) { fatalError("not used") }
    private func film(_ drag: NSDraggingInfo) -> URL? {
        let rule: [NSPasteboard.ReadingOptionKey: Any] = [.urlReadingFileURLsOnly: true, .urlReadingContentsConformToTypes: [UTType.mpeg4Movie.identifier, UTType.quickTimeMovie.identifier]]
        return drag.draggingPasteboard.readObjects(forClasses: [NSURL.self], options: rule)?.first as? URL
    }
    override func draggingEntered(_ sender: NSDraggingInfo) -> NSDragOperation {
        guard film(sender) != nil else { return [] }
        tilde?.catching = true
        return .copy
    }
    override func draggingExited(_ sender: NSDraggingInfo?) { tilde?.catching = false }
    override func performDragOperation(_ sender: NSDraggingInfo) -> Bool {
        tilde?.catching = false
        guard let url = film(sender) else { return false }
        tilde?.hangYours(url)
        return true
    }
}
/// The ~ in the menu bar. Hold a video over it and the menu opens to catch it.
final class Door: Dropzone {
    override func mouseDown(with event: NSEvent) { tilde?.tap() }
    override func rightMouseDown(with event: NSEvent) { tilde?.tap() }
    override func draggingEntered(_ sender: NSDraggingInfo) -> NSDragOperation {
        let answer = super.draggingEntered(sender)
        if answer != [], let tilde, !tilde.open { tilde.openMenu(); tilde.catching = true }
        return answer
    }
}

@main
struct Main {
    @MainActor static let tilde = Tilde()                                    // NSApplication doesn't keep its delegate alive, so this does
    @MainActor static func main() {
        Look.loadFonts()
        if CommandLine.arguments.contains("--check") { exit(Store.check() ? 0 : 1) }
        let app = NSApplication.shared
        if CommandLine.arguments.contains("--desktops") { Still().report(); print("the lock screen: \(!Lock.offered ? "not on this macOS" : Lock().prepare() ? "can move" : "the calls have gone")"); Diary.read(Diary.lock).forEach { print("  \($0)") }; print("the wall:"); Diary.read(Diary.wall).forEach { print("  \($0)") }; exit(0) }
        if CommandLine.arguments.contains("--draw") { tilde.draw(); exit(0) }
        app.setActivationPolicy(.accessory)
        app.delegate = tilde
        app.run()
    }
}
