//  The lock screen.
//
//  When you lock your Mac, macOS hides every app's windows and shows its own wallpaper. That's the still from Still.swift. This lays the same
//  wallpaper over that still, moving. It fades out to nothing round the clock and round the place where you type your password, so there you go
//  on seeing the still.
//
//  Which means that nothing big may cross that edge, or it comes apart: half a horse walking on legs that stand still. So each of the eight has
//  a second film, made for here (shelf/<slug>/lock.mp4), and the still is its first frame. What's near the edge hardly moves. The further from
//  the clock and the password, the more it lives. So whatever is near those two has to be something that can stand still: a horse with her hooves
//  down, eggs on the road, an empty sky. Never something falling.
//
//  It only shows. It can't be clicked, it never sees a key you press, and it's gone the moment you unlock. It's off until you switch it on.
//
//  Apple has no proper way to do this. The five calls below aren't documented, so they're looked up by name, like the ones in Still.swift.
//  macOS 27 stopped apps from doing it, so there, and wherever the calls have gone, the switch isn't offered and you keep the still.

import AppKit
import AVFoundation
import CoreGraphics

/// A layer of the screen that macOS keeps above the lock screen, and below your notifications.
private struct Sky {
    typealias Me = @convention(c) () -> Int32
    typealias Three = @convention(c) (Int32, Int32, Int32) -> Int32
    typealias Show = @convention(c) (Int32, CFArray) -> Int32
    typealias Move = @convention(c) (Int32, Int32, CFArray, Int32) -> Int32
    private let me: Int32, space: Int32, move: Move

    init?() {
        guard let light = dlopen("/System/Library/PrivateFrameworks/SkyLight.framework/Versions/A/SkyLight", RTLD_NOW),
              let a = dlsym(light, "SLSMainConnectionID"), let b = dlsym(light, "SLSSpaceCreate"), let c = dlsym(light, "SLSSpaceSetAbsoluteLevel"),
              let d = dlsym(light, "SLSShowSpaces"), let e = dlsym(light, "SLSSpaceAddWindowsAndRemoveFromSpaces") else { return nil }
        let line = unsafeBitCast(a, to: Me.self)(), sheet = unsafeBitCast(b, to: Three.self)(line, 1, 0)
        guard sheet != 0 else { return nil }
        _ = unsafeBitCast(c, to: Three.self)(line, sheet, 350)               // the lock screen is 300, and notifications on top of it are 400
        _ = unsafeBitCast(d, to: Show.self)(line, [NSNumber(value: sheet)] as CFArray)
        (me, space, move) = (line, sheet, unsafeBitCast(e, to: Move.self))
    }
    /// 0 when macOS allowed it.
    func lift(_ window: NSWindow) -> Int32 { move(me, space, [NSNumber(value: window.windowNumber)] as CFArray, 7) }
}

/// One moving wallpaper, on one locked screen.
private final class Pane: NSWindow {
    private let player = AVQueuePlayer(), picture = AVPlayerLayer(), room = CALayer(), stage = CALayer()
    private var loop: AVPlayerLooper?

    init(on place: NSScreen, _ film: URL) {
        super.init(contentRect: place.frame, styleMask: .borderless, backing: .buffered, defer: false)
        level = NSWindow.Level(rawValue: NSWindow.Level.mainMenu.rawValue + 3)
        collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]
        isReleasedWhenClosed = false
        ignoresMouseEvents = true
        hasShadow = false
        canHide = false
        animationBehavior = .none
        isOpaque = false
        backgroundColor = .clear
        alphaValue = 0
        let view = NSView(frame: NSRect(origin: .zero, size: place.frame.size))
        view.layer = room
        view.wantsLayer = true
        contentView = view
        setFrame(place.frame, display: true)
        room.frame = view.bounds
        player.isMuted = true
        player.preventsDisplaySleepDuringVideoPlayback = false
        picture.player = player
        picture.videoGravity = .resizeAspectFill
        picture.frame = room.bounds
        stage.frame = room.bounds
        stage.addSublayer(picture)
        room.addSublayer(stage)
        let veil = CALayer()
        veil.frame = room.bounds
        veil.contentsGravity = .resize
        veil.contents = Lock.veil(place.frame.size)
        stage.mask = veil                                                    // no veil, no picture: with nothing in it, a mask hides everything
        loop = AVPlayerLooper(player: player, templateItem: AVPlayerItem(asset: Store.sealed(film)))
    }
    override var canBecomeKey: Bool { false }                                // so it can never be the one you're typing into
    override var canBecomeMain: Bool { false }
    override func constrainFrameRect(_ frameRect: NSRect, to screen: NSScreen?) -> NSRect { frameRect }

    var ready: Bool { picture.isReadyForDisplay }
    /// The same two questions as on the wall: how far into the film it is, and whether the player has given up.
    var moment: Double { let now = player.currentTime().seconds; return now.isFinite ? now : 0 }
    var failed: Bool { player.status == .failed || loop?.status == .failed || player.currentItem?.status == .failed }
    /// Its size and place, in macOS's words and not ours. For the notes.
    var whereabouts: String {
        let facts = (CGWindowListCopyWindowInfo([.optionIncludingWindow], CGWindowID(windowNumber)) as? [[String: Any]])?.first
        guard let box = facts?[kCGWindowBounds as String] as? NSDictionary, let at = CGRect(dictionaryRepresentation: box as CFDictionary) else { return "nowhere" }
        return "\(Int(at.width))x\(Int(at.height)) at \(Int(at.minX)),\(Int(at.minY))"
    }
    func move(_ on: Bool) { on ? player.play() : player.pause() }
    func appear() {
        NSAnimationContext.runAnimationGroup { context in
            context.duration = 1.2
            self.animator().alphaValue = 1
        }
    }
    func takeDown() { alphaValue = 0; loop?.disableLooping(); player.pause(); player.removeAllItems(); orderOut(nil); close() }
}

@MainActor
final class Lock {
    /// Only where the clock is at the top and the password at the bottom, which the veil below counts on, and before Apple stopped it.
    nonisolated static let offered = (14...26).contains(ProcessInfo.processInfo.operatingSystemVersion.majorVersion)
    private lazy var sky: Sky? = Lock.offered ? Sky() : nil
    private var panes: [Pane] = [], watch: Task<Void, Never>?, busy: NSObjectProtocol?, awake = true, mended = 0
    /// Called just before anything goes up, the first time and every time it starts over. If it brings tilde down, tilde should know next time what it was doing.
    var careful: (@MainActor () -> Void)?

    /// macOS keeps a public list of facts about the session.
    private static var facts: [String: Any] { (CGSessionCopyCurrentDictionary() as? [String: Any]) ?? [:] }
    /// Is it you at the screen? You can be signed in, and locked, while someone else is using this Mac. If macOS doesn't say, it's you.
    static var yourTurn: Bool { (facts["kCGSSessionOnConsoleKey"] as? Bool) != false }
    /// Is it locked right now, with you in front of it?
    static var locked: Bool { yourTurn && (facts["CGSSessionScreenIsLocked"] as? Bool) == true }
    /// Finds the calls while you're there, not in the middle of locking. False if they've gone.
    func prepare() -> Bool { sky != nil }

    /// `rest` is how long macOS gets to put its own still up first.
    func show(_ film: URL, after rest: Double) {
        drop()
        guard Lock.locked, let sky else { return }                           // whoever asked, macOS has the last word
        if NSScreen.screens.isEmpty { return }                               // the lid is shut. When a screen comes back, tilde hears of it and asks again
        careful?()
        busy = ProcessInfo.processInfo.beginActivity(options: .userInitiatedAllowingIdleSystemSleep, reason: "a wallpaper on the lock screen")
        panes = NSScreen.screens.map { Pane(on: $0, film) }
        var said: [Int32] = []
        for pane in panes { pane.orderFrontRegardless(); said.append(sky.lift(pane)) }
        note("cut for \(panes.map { "\(Int($0.frame.width))x\(Int($0.frame.height))" }.joined(separator: " and ")), macOS said \(said)")
        /* 0 is a yes. After anything else, that pane is still down among the ordinary windows, and could lie over your desktop for a moment when you unlock */
        guard said.allSatisfy({ $0 == 0 }) else { drop("macOS wouldn't have it on the lock screen. down"); return }
        watch = Task { [weak self] in
            for _ in 0..<80 { if self?.panes.allSatisfy({ $0.ready }) != false { break }; try? await Task.sleep(nanoseconds: 25_000_000) }
            try? await Task.sleep(nanoseconds: UInt64(rest * 1_000_000_000))
            if Task.isCancelled { return }
            guard let self else { return }
            guard Lock.locked, self.fits else { self.drop(Lock.locked ? "a screen changed before it showed. down" : "it wasn't locked after all. down"); return }
            self.note("moving, ready: \(self.panes.map { $0.ready }). macOS has it as \(self.panes.map { $0.whereabouts }.joined(separator: " and "))")
            self.panes.forEach { $0.move(self.awake); $0.appear() }
            /* macOS says when you've unlocked, and when a screen comes or goes. If that word ever goes missing, this notices by itself. And if the film has stopped, which a long sleep can do, it starts over */
            var last: [Double] = [], still = 0
            while !Task.isCancelled {
                try? await Task.sleep(nanoseconds: 1_500_000_000)
                if Task.isCancelled { return }
                guard Lock.locked, self.fits else { self.drop(Lock.locked ? "noticed a screen had changed. down" : "noticed it was unlocked. down"); return }
                let now = self.panes.map { $0.moment }
                still = self.awake && (self.panes.contains { $0.failed } || now == last) ? still + 1 : 0
                last = now
                if still > 1, self.mended < 3 { self.mended += 1; self.note("it had stopped. starting over"); self.show(film, after: 0); return }
            }
        }
    }
    /// The see-through parts are cut for one size of screen, in one place. On any other they'd be in the wrong spot, and the wallpaper could lie over the password.
    var fits: Bool { panes.map { $0.frame } == NSScreen.screens.map { $0.frame } }
    func move(_ on: Bool) {
        if on != awake, !panes.isEmpty { note(on ? "moving again" : "holding still") }
        awake = on
        panes.forEach { $0.move(on) }
    }
    /// What happened the last few times, for `Tilde --desktops`. You can't watch the menu while the screen is locked.
    func note(_ what: String) { Diary.write(what, in: Diary.lock) }
    /// Down it comes. `why` is for the notes.
    func drop(_ why: String? = nil) {
        let wasUp = !panes.isEmpty
        watch?.cancel()
        watch = nil
        panes.forEach { $0.takeDown() }
        panes = []
        if let busy { ProcessInfo.processInfo.endActivity(busy) }
        busy = nil
        if let why { mended = 0; if wasUp { note(why) } }                    // last, so writing it down never keeps the wallpaper up
    }

    // MARK: the veil

    /// How much of the wallpaper shows at this spot, from 0 to 1, measured from the top left. Nothing at all over the clock, the password or the menu bar.
    /// Nor over a message of your own: macOS puts it above your name, four lines of 375 points at most, and its top is 302 points from the bottom of the screen.
    nonisolated static func shows(_ spot: CGPoint, _ size: CGSize) -> CGFloat {
        let across = abs(spot.x - size.width / 2), soft = 0.13 * size.height
        func ease(_ v: CGFloat) -> CGFloat { let t = min(1, max(0, v)); return t * t * (3 - 2 * t) }
        let clock = hypot(max(0, across - max(260, 0.17 * size.width)), max(0, spot.y - max(220, 0.27 * size.height)))
        let door = hypot(max(0, across - max(230, 0.17 * size.width)), max(0, size.height - max(310, 0.30 * size.height) - spot.y))
        return ease(clock / soft) * ease(door / soft) * ease((spot.y - 44) / 60)
    }
    /// The same as a small picture, white where it shows. The screen stretches it, which only makes it softer.
    nonisolated static func veil(_ size: CGSize) -> CGImage? {
        guard size.width > 0, size.height > 0 else { return nil }
        let wide = 360, tall = max(2, Int(360 * size.height / size.width))
        var dots = [UInt8](repeating: 0, count: wide * tall * 4)
        for y in 0..<tall { for x in 0..<wide {
            let spot = CGPoint(x: (CGFloat(x) + 0.5) / CGFloat(wide) * size.width, y: (CGFloat(y) + 0.5) / CGFloat(tall) * size.height)
            let dot = UInt8(255 * shows(spot, size)), at = (y * wide + x) * 4
            for part in 0..<4 { dots[at + part] = dot }
        } }
        guard let data = CGDataProvider(data: Data(dots) as CFData) else { return nil }
        return CGImage(width: wide, height: tall, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: wide * 4, space: CGColorSpaceCreateDeviceRGB(),
                       bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue), provider: data, decode: nil, shouldInterpolate: true, intent: .defaultIntent)
    }
    /// For `Tilde --check`: on every size of screen, nothing over the clock or the password, and something everywhere else.
    nonisolated static func polite() -> Bool {
        for size in [CGSize(width: 1280, height: 800), CGSize(width: 1512, height: 982), CGSize(width: 1728, height: 1117), CGSize(width: 2560, height: 1440), CGSize(width: 3840, height: 1600), CGSize(width: 1080, height: 1920)] {
            for along in stride(from: CGFloat(0), through: 220, by: 20) {
                let middle = size.width / 2
                for x in [middle - along, middle + along] {
                    for y in stride(from: CGFloat(0), through: 300, by: 10) where shows(CGPoint(x: x, y: size.height - y), size) > 0 { return false }     // where you type, and a message above it
                    for y in stride(from: CGFloat(0), through: 210, by: 10) where shows(CGPoint(x: x, y: y), size) > 0 { return false }                  // the time
                }
            }
            if shows(CGPoint(x: size.width * 0.04, y: size.height * 0.6), size) < 0.9 { return false }
        }
        return veil(CGSize(width: 1728, height: 1117)) != nil
    }
}
