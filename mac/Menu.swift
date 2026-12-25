//  The menu, drawn like the site: black, square, and white for whatever is up.

import AppKit
import AVFoundation
import CoreText
import SwiftUI

// MARK: - Colours and letters

enum Look {
    static let fonts = ["TildeText-Regular", "TildeTextStrong-Regular", "TildeDisplay-Regular"]
    static func loadFonts() {
        for font in fonts { if let file = Bundle.main.url(forResource: font, withExtension: "ttf", subdirectory: "fonts") { CTFontManagerRegisterFontsForURL(file as CFURL, .process, nil) } }
    }
    static func text(_ size: CGFloat) -> Font { .custom(fonts[0], fixedSize: size) }
    static func strong(_ size: CGFloat) -> Font { .custom(fonts[1], fixedSize: size) }
    static func display(_ size: CGFloat) -> Font { .custom(fonts[2], fixedSize: size) }

    static func grey(_ hex: UInt32) -> Color { Color(.sRGB, red: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255, opacity: 1) }
    static let soft = grey(0xa8a8a8), quiet = grey(0x8c8c8c), line = grey(0x2b2b2b), near = grey(0x262626), warm = grey(0xe8a878)
    static let edge = Color.white.opacity(0.25)

    /// The ~ for the menu bar. A template, so macOS colours it to suit the bar.
    static let mark: NSImage = {
        let picture = NSImage(size: NSSize(width: 18, height: 18), flipped: true) { _ in
            let line = NSBezierPath()
            line.move(to: NSPoint(x: 7.8, y: 18.6))
            line.curve(to: NSPoint(x: 16, y: 16), controlPoint1: NSPoint(x: 9.5, y: 13.6), controlPoint2: NSPoint(x: 12.9, y: 13))
            line.curve(to: NSPoint(x: 24.2, y: 13.4), controlPoint1: NSPoint(x: 19.1, y: 19), controlPoint2: NSPoint(x: 22.5, y: 18.4))
            line.lineWidth = 3.1
            line.lineCapStyle = .round
            var fit = AffineTransform(translationByX: -3, byY: -3)              // the drawing sits in a 32-point circle, so crop to the middle 26
            fit.append(AffineTransform(scale: 18.0 / 26.0))
            line.transform(using: fit)
            line.lineWidth = 3.1 * 18 / 26
            NSColor.black.setStroke()
            line.stroke()
            return true
        }
        picture.isTemplate = true
        return picture
    }()
    static let icons = each("icon.png"), stills = each("poster.jpg")
    private static func each(_ part: String) -> [String: NSImage] {
        var all: [String: NSImage] = [:]
        for piece in Store.pieces { all[piece.slug] = NSImage(contentsOf: Store.part(piece.slug, part)) }
        return all
    }
}

// MARK: - The menu

struct MenuView: View {
    @ObservedObject var tilde: Tilde

    private var shown: String? { tilde.look ?? tilde.up }
    private var still: NSImage? { shown.flatMap { $0 == Store.yours ? tilde.poster : Look.stills[$0] } }
    private var title: String {
        if tilde.catching { return "let go" }
        guard let shown else { return "nothing up yet" }
        return Store.name(shown)
    }
    private var status: String {
        if tilde.catching { return "to hang it" }
        guard let shown else { return "pick one" }
        if shown != tilde.up { return "click to hang it" }
        if tilde.held { return "holding still" }
        return tilde.resting ? "still, to save battery" : "on your wall"
    }
    private var rows: [[Piece]] { stride(from: 0, to: Store.pieces.count, by: 4).map { Array(Store.pieces[$0..<min($0 + 4, Store.pieces.count)]) } }

    var body: some View {
        VStack(spacing: 0) {
            window
            /* eight slabs side by side, with a hair of grey between them */
            VStack(spacing: 1) {
                ForEach(rows.indices, id: \.self) { row in
                    HStack(spacing: 1) {
                        ForEach(rows[row], id: \.slug) { piece in
                            Tile(piece: piece, up: piece.slug == tilde.up, pick: { pick(piece.slug) }, point: { point(piece.slug, $0) })
                        }
                    }
                }
            }
            .padding(.vertical, 1)
            .background(Look.line)
            OwnRow(tilde: tilde, point: { point(Store.yours, $0) })
            Look.line.frame(height: 1)
            feet.padding(EdgeInsets(top: 8, leading: 22, bottom: 12, trailing: 22))
        }
        .frame(width: 392)
        .foregroundColor(.white)
        .background(Color.black)
        .overlay(Rectangle().strokeBorder(Look.edge, lineWidth: 1).allowsHitTesting(false))
    }

    private func pick(_ slug: String) { if slug != tilde.up { tilde.hang(slug) } }
    private func point(_ slug: String, _ on: Bool) { if on { tilde.look = slug } else if tilde.look == slug { tilde.look = nil } }

    private var window: some View {
        ZStack(alignment: .bottom) {
            Color.black
            if let still { Image(nsImage: still).resizable().aspectRatio(contentMode: .fill).frame(width: 392, height: 246).clipped().id(shown).transition(.opacity) }
            Peephole(slug: shown, take: tilde.takes, moving: tilde.open && !tilde.resting && !(tilde.held && shown == tilde.up))
            LinearGradient(stops: [.init(color: .clear, location: 0.5), .init(color: .black.opacity(0.85), location: 0.88), .init(color: .black, location: 1)], startPoint: .top, endPoint: .bottom).allowsHitTesting(false)
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text(title).font(Look.display(25)).tracking(-0.4)
                Spacer(minLength: 0)
                Text(status).font(Look.text(13)).foregroundColor(Look.grey(0xc4c4c4))
            }
            .lineLimit(1)
            .padding(EdgeInsets(top: 0, leading: 22, bottom: 14, trailing: 22))
        }
        .frame(width: 392, height: 246)
        .animation(.easeOut(duration: 0.16), value: shown)
        .clipped()
        .overlay(Rectangle().strokeBorder(Color.white.opacity(tilde.catching ? 1 : 0), lineWidth: 2).allowsHitTesting(false))
        .accessibilityElement(children: .combine)
    }

    private var feet: some View {
        VStack(spacing: 0) {
            Toggle(tilde.settled ? "there when i log in" : "move me to applications first", isOn: Binding(get: { tilde.login }, set: { tilde.atLogin($0) }))
                .toggleStyle(Flick()).disabled(!tilde.settled).frame(height: 42)
            if Lock.offered {
                Toggle("alive on the lock screen", isOn: Binding(get: { tilde.locks }, set: { tilde.onLock($0) })).toggleStyle(Flick()).frame(height: 42)
            }
            HStack(spacing: 22) {
                Button { tilde.hold(!tilde.held) } label: {
                    HStack(spacing: 7) {
                        Image(systemName: tilde.held ? "play.fill" : "pause").font(.system(size: 11, weight: .medium)).foregroundColor(Look.soft).frame(width: 12)
                        Text(tilde.held ? "carry on" : "hold still")
                    }
                }
                .disabled(tilde.up == nil)
                Button("take it down") { tilde.takeDown() }.disabled(tilde.up == nil)
                Spacer(minLength: 0)
                Button("quit") { tilde.quit() }.foregroundColor(Look.quiet)
            }
            .buttonStyle(Word())
            .frame(height: 40)
        }
        .font(Look.text(14.5))
    }
}

/// One wallpaper. The one that's up is the white one.
struct Tile: View {
    let piece: Piece, up: Bool, pick: () -> Void, point: (Bool) -> Void
    @State private var near = false

    var body: some View {
        Button(action: pick) {
            ZStack {
                up ? Color.white : near ? Look.near : Color.black
                if let icon = Look.icons[piece.slug] {
                    Image(nsImage: icon).renderingMode(.template).resizable().frame(width: 31, height: 31).foregroundColor(up ? Color.black : Color.white)
                }
            }
            .frame(maxWidth: .infinity)
            .frame(height: 92)
            .contentShape(Rectangle())
        }
        .buttonStyle(Press())
        .animation(.easeOut(duration: 0.14), value: near)
        .animation(.easeOut(duration: 0.14), value: up)
        .onHover { near = $0; point($0) }
        .help(piece.name)
        .accessibilityLabel(piece.name)
        .accessibilityAddTraits(up ? .isSelected : [])
    }
}

/// Your own one: click to choose a video, or drop one anywhere on the menu.
struct OwnRow: View {
    @ObservedObject var tilde: Tilde
    let point: (Bool) -> Void
    @State private var near = false

    var body: some View {
        HStack(spacing: 16) {
            Button { if tilde.poster != nil, tilde.up != Store.yours { tilde.hang(Store.yours) } else { tilde.choose() } } label: {
                HStack(spacing: 16) {
                    ZStack {
                        if let poster = tilde.poster {
                            Image(nsImage: poster).resizable().aspectRatio(contentMode: .fill).frame(width: 40, height: 46).clipped()
                            Rectangle().strokeBorder(Color.white.opacity(0.25), lineWidth: 1)
                        } else {
                            Rectangle().strokeBorder(Color.white.opacity(tilde.catching ? 1 : 0.35), lineWidth: 1)
                            Image(systemName: "plus").font(.system(size: 14, weight: .regular))
                        }
                    }
                    .frame(width: 40, height: 46)
                    VStack(alignment: .leading, spacing: 2) {
                        Text("hang your own").font(Look.strong(15))
                        Text(tilde.trouble ?? "made one on the site? drop it on the ~").font(Look.text(13.5)).foregroundColor(tilde.trouble == nil ? Look.soft : Look.warm)
                    }
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                    Spacer(minLength: 0)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(Press())
            if tilde.poster != nil { Button("swap") { tilde.choose() }.buttonStyle(Word()).font(Look.text(14)).foregroundColor(Look.soft) }
        }
        .padding(EdgeInsets(top: 17, leading: 22, bottom: 17, trailing: 22))
        .background(near ? Look.near : Color.black)
        .onHover { near = $0; if tilde.poster != nil { point($0) } }
    }
}

// MARK: - Small parts

struct Press: ButtonStyle { func makeBody(configuration: Configuration) -> some View { configuration.label.opacity(configuration.isPressed ? 0.75 : 1) } }

struct Word: ButtonStyle {
    @Environment(\.isEnabled) private var on
    func makeBody(configuration: Configuration) -> some View { configuration.label.frame(height: 40).contentShape(Rectangle()).opacity(!on ? 0.4 : configuration.isPressed ? 0.6 : 1) }
}

struct Flick: ToggleStyle {
    @Environment(\.isEnabled) private var on
    func makeBody(configuration: Configuration) -> some View {
        Button { configuration.isOn.toggle() } label: {
            HStack {
                configuration.label
                Spacer(minLength: 0)
                Rectangle().fill(configuration.isOn ? Color.white : Look.line).frame(width: 40, height: 22)
                    .overlay(alignment: configuration.isOn ? .trailing : .leading) { Rectangle().fill(configuration.isOn ? Color.black : Look.soft).frame(width: 14, height: 16).padding(3) }
                    .animation(.easeOut(duration: 0.15), value: configuration.isOn)
            }
            .contentShape(Rectangle())
            .opacity(on ? 1 : 0.5)
        }
        .buttonStyle(Press())
        .accessibilityAddTraits(configuration.isOn ? .isSelected : [])
    }
}

/// The moving picture in the little window. It lies over the still, and starts if you stay a moment.
struct Peephole: NSViewRepresentable {
    let slug: String?, take: Int, moving: Bool
    func makeNSView(context: Context) -> Peep { Peep(frame: .zero) }
    func updateNSView(_ view: Peep, context: Context) { view.show(slug, take, moving: moving && !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion) }
}

final class Peep: NSView {
    private var player: AVQueuePlayer?, loop: AVPlayerLooper?, picture: AVPlayerLayer?
    private var slug: String?, take = 0, moving = false, wait: Task<Void, Never>?, calm: Task<Void, Never>?

    override init(frame: NSRect) {
        super.init(frame: frame)
        layer = CALayer()
        layer?.masksToBounds = true
        wantsLayer = true
    }
    required init?(coder: NSCoder) { fatalError("not used") }
    override func setFrameSize(_ size: NSSize) {
        super.setFrameSize(size)
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        picture?.frame = CGRect(origin: .zero, size: size)
        CATransaction.commit()
    }
    func show(_ next: String?, _ version: Int, moving on: Bool) {
        moving = on
        if next != slug || (next == Store.yours && version != take) {
            (slug, take) = (next, version)
            stop()
        }
        if on, player == nil, wait == nil, slug != nil {
            wait = Task { [weak self] in
                try? await Task.sleep(nanoseconds: 180_000_000)
                guard let self, !Task.isCancelled else { return }
                self.start()
            }
        }
        on ? player?.play() : player?.pause()
    }
    private func start() {
        guard let slug, let film = slug == Store.yours ? Store.yourFilm : Store.part(slug, "preview.mp4") else { return }
        if slug == Store.yours {                                             // a stranger's video. If this is what brings tilde down, it should know next time
            UserDefaults.standard.set(true, forKey: "peeking")
            calm = Task {
                try? await Task.sleep(nanoseconds: 3_000_000_000)
                if !Task.isCancelled { UserDefaults.standard.removeObject(forKey: "peeking") }
            }
        }
        let next = AVQueuePlayer()
        next.isMuted = true
        next.preventsDisplaySleepDuringVideoPlayback = false
        loop = AVPlayerLooper(player: next, templateItem: AVPlayerItem(asset: Store.sealed(film)))
        let over = AVPlayerLayer(player: next)
        over.videoGravity = .resizeAspectFill
        over.frame = bounds
        layer?.addSublayer(over)
        (player, picture) = (next, over)
        if moving { next.play() }
    }
    private func stop() {
        wait?.cancel()
        wait = nil
        if let calm { calm.cancel(); UserDefaults.standard.removeObject(forKey: "peeking") }
        calm = nil
        loop?.disableLooping()
        player?.pause()
        picture?.removeFromSuperlayer()
        (player, loop, picture) = (nil, nil, nil)
    }
}
