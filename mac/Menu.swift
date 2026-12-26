//  The menu: one drop of glass with the wall showing through it, and white for whatever is up.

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
    static let soft = grey(0xc2c2c2), warm = grey(0xf0b487)
    static let drop = LinearGradient(colors: [.white, grey(0xe4e5ea)], startPoint: .top, endPoint: .bottom)
    /// Glass is brightest where the light comes in, top left, and again where it leaves, bottom right.
    static let rim = LinearGradient(stops: [.init(color: .white.opacity(0.52), location: 0), .init(color: .white.opacity(0.13), location: 0.34), .init(color: .white.opacity(0.09), location: 0.66), .init(color: .white.opacity(0.32), location: 1)], startPoint: .topLeading, endPoint: .bottomTrailing)
    /// A box inside a box is less round by exactly the gap between them, so the curves run side by side.
    static let round: CGFloat = 30, gap: CGFloat = 8, inner: CGFloat = 22, box: CGFloat = 18
    /// Clear space round the pane, for its shadow to fall in. macOS would cut the shadow from the window, which is square.
    static let air = EdgeInsets(top: 14, leading: 40, bottom: 52, trailing: 40)
    static let posing = CommandLine.arguments.contains("--draw")             // glass can't be photographed from inside, so the pictures get a plain dark pane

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
        VStack(spacing: Look.gap) {
            window
            VStack(spacing: 6) {
                ForEach(rows.indices, id: \.self) { row in
                    HStack(spacing: 6) {
                        ForEach(rows[row], id: \.slug) { piece in
                            Tile(piece: piece, up: piece.slug == tilde.up, pick: { pick(piece.slug) }, point: { point(piece.slug, $0) })
                        }
                    }
                }
            }
            OwnRow(tilde: tilde, point: { point(Store.yours, $0) })
            switches
            buttons
        }
        .padding(Look.gap)
        .frame(width: 392)
        .foregroundColor(.white)
        .background(Backing())
        .background(Shade())
        .padding(Look.air)
    }

    private func pick(_ slug: String) { if slug != tilde.up { tilde.hang(slug) } }
    private func point(_ slug: String, _ on: Bool) { if on { tilde.look = slug } else if tilde.look == slug { tilde.look = nil } }

    private var window: some View {
        let shape = RoundedRectangle(cornerRadius: Look.inner, style: .continuous)
        return ZStack(alignment: .bottom) {
            Color.black
            if let still { Image(nsImage: still).resizable().aspectRatio(contentMode: .fill).frame(width: 376, height: 236).clipped().id(shown).transition(.opacity) }
            Peephole(slug: shown, take: tilde.takes, moving: tilde.open && !tilde.resting && !(tilde.held && shown == tilde.up))
            LinearGradient(stops: [.init(color: .clear, location: 0.46), .init(color: .black.opacity(0.82), location: 1)], startPoint: .top, endPoint: .bottom).allowsHitTesting(false)
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text(title).font(Look.display(24)).tracking(-0.4)
                Spacer(minLength: 0)
                Text(status).font(Look.text(13)).foregroundColor(Look.grey(0xd2d2d2))
            }
            .lineLimit(1)
            .padding(EdgeInsets(top: 0, leading: 18, bottom: 13, trailing: 18))
        }
        .frame(width: 376, height: 236)
        .animation(.easeOut(duration: 0.16), value: shown)
        .clipShape(shape)
        .overlay(shape.strokeBorder(tilde.catching ? AnyShapeStyle(Color.white) : AnyShapeStyle(Look.rim), lineWidth: tilde.catching ? 3 : 1).allowsHitTesting(false))
        .accessibilityElement(children: .combine)
    }

    private var switches: some View {
        VStack(spacing: 0) {
            Toggle(tilde.settled ? "there when i log in" : "move me to applications first", isOn: Binding(get: { tilde.login }, set: { tilde.atLogin($0) }))
                .toggleStyle(Flick()).disabled(!tilde.settled).frame(height: 42)
            if Lock.offered {
                Color.white.opacity(0.1).frame(height: 1)
                Toggle("alive on the lock screen", isOn: Binding(get: { tilde.locks }, set: { tilde.onLock($0) })).toggleStyle(Flick()).frame(height: 42)
            }
        }
        .font(Look.text(14.5))
        .padding(.horizontal, 14)
        .drop(RoundedRectangle(cornerRadius: Look.box, style: .continuous))
    }

    private var buttons: some View {
        HStack(spacing: 6) {
            Button { tilde.hold(!tilde.held) } label: {
                HStack(spacing: 7) {
                    Image(systemName: tilde.held ? "play.fill" : "pause.fill").font(.system(size: 10.5, weight: .medium)).frame(width: 12)
                    Text(tilde.held ? "carry on" : "hold still")
                }
            }
            .buttonStyle(Bead())
            .disabled(tilde.up == nil)
            Button("take it down") { tilde.takeDown() }.buttonStyle(Bead()).disabled(tilde.up == nil)
            Button("quit") { tilde.quit() }.buttonStyle(Bead(width: 76)).foregroundColor(Look.soft)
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
                Color.clear
                if let icon = Look.icons[piece.slug] {
                    Image(nsImage: icon).renderingMode(.template).resizable().frame(width: 30, height: 30).foregroundColor(up ? Color.black : Color.white)
                }
            }
            .frame(maxWidth: .infinity)
            .frame(height: 74)
            .drop(RoundedRectangle(cornerRadius: Look.box, style: .continuous), lit: up, near: near)
            .contentShape(Rectangle())
        }
        .buttonStyle(Press())
        .animation(.easeOut(duration: 0.14), value: near)
        .animation(.easeOut(duration: 0.18), value: up)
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
        let thumb = RoundedRectangle(cornerRadius: 11, style: .continuous)
        return HStack(spacing: 13) {
            Button { if tilde.poster != nil, tilde.up != Store.yours { tilde.hang(Store.yours) } else { tilde.choose() } } label: {
                HStack(spacing: 13) {
                    ZStack {
                        if let poster = tilde.poster {
                            Image(nsImage: poster).resizable().aspectRatio(contentMode: .fill).frame(width: 44, height: 44).clipShape(thumb)
                        } else {
                            thumb.fill(Color.white.opacity(tilde.catching ? 0.35 : 0.12))
                            Image(systemName: "plus").font(.system(size: 15, weight: .medium))
                        }
                        thumb.strokeBorder(Look.rim, lineWidth: 1)
                    }
                    .frame(width: 44, height: 44)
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
            if tilde.poster != nil { Button("swap") { tilde.choose() }.buttonStyle(Bead(width: 62, height: 32)).font(Look.text(13.5)) }
        }
        .padding(EdgeInsets(top: 11, leading: 12, bottom: 11, trailing: 12))
        .drop(RoundedRectangle(cornerRadius: Look.box, style: .continuous), near: near)
        .animation(.easeOut(duration: 0.14), value: near)
        .onHover { near = $0; if tilde.poster != nil { point($0) } }
    }
}

// MARK: - Small parts

/// The pane itself. On macOS 26 it's Apple's own Liquid Glass, which bends what's behind it. Before that, the frosted kind every Mac has.
struct Backing: View {
    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Look.round, style: .continuous)
        ZStack {
            if Look.posing { shape.fill(Look.grey(0x15161a)) } else { Pour() }
            if !Backing.liquid { shape.strokeBorder(Look.rim, lineWidth: 1) }
        }
        .allowsHitTesting(false)
    }
    static var liquid: Bool { if #available(macOS 26.0, *) { return !Look.posing } else { return false } }
}
/// The pane's shadow without the pane: whatever would fall underneath is cut away, or it would show through the glass.
struct Shade: View {
    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Look.round, style: .continuous)
        shape.fill(Color.black)
            .shadow(color: .black.opacity(0.22), radius: 3, y: 1)
            .shadow(color: .black.opacity(0.34), radius: 18, y: 12)
            .padding(Look.air)
            .mask(ZStack { Rectangle(); shape.padding(Look.air).blendMode(.destinationOut) }.compositingGroup())
            .padding(EdgeInsets(top: -Look.air.top, leading: -Look.air.leading, bottom: -Look.air.bottom, trailing: -Look.air.trailing))
            .allowsHitTesting(false)
            .accessibilityHidden(true)
    }
}
struct Pour: NSViewRepresentable {
    func makeNSView(context: Context) -> NSView {
        if #available(macOS 26.0, *) {
            let glass = NSGlassEffectView()
            glass.style = .regular
            glass.cornerRadius = Look.round
            glass.tintColor = NSColor.black.withAlphaComponent(0.56)         // white words have to read over a white window too
            return glass
        }
        let frost = NSVisualEffectView(), side = Look.round * 2 + 1
        frost.material = .hudWindow
        frost.blendingMode = .behindWindow
        frost.state = .active
        let mask = NSImage(size: NSSize(width: side, height: side), flipped: false) { NSBezierPath(roundedRect: $0, xRadius: Look.round, yRadius: Look.round).fill(); return true }
        mask.capInsets = NSEdgeInsets(top: Look.round, left: Look.round, bottom: Look.round, right: Look.round)
        mask.resizingMode = .stretch
        frost.maskImage = mask
        return frost
    }
    func updateNSView(_ view: NSView, context: Context) {}
}

/// A drop on the pane: a little clearer than what it lies on, lit along its edge. The lit one is solid light.
struct Drop<S: InsettableShape>: ViewModifier {
    let shape: S, lit: Bool, near: Bool
    func body(content: Content) -> some View {
        content
            .background(shape.fill(lit ? AnyShapeStyle(Look.drop) : AnyShapeStyle(Color.white.opacity(near ? 0.18 : 0.085))))
            .overlay(shape.strokeBorder(Look.rim, lineWidth: 1).opacity(lit ? 0 : 1).allowsHitTesting(false))
    }
}
extension View { func drop<S: InsettableShape>(_ shape: S, lit: Bool = false, near: Bool = false) -> some View { modifier(Drop(shape: shape, lit: lit, near: near)) } }

struct Press: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View { configuration.label.scaleEffect(configuration.isPressed ? 0.965 : 1).animation(.spring(response: 0.26, dampingFraction: 0.6), value: configuration.isPressed) }
}

/// A button you can see is a button: a long drop with a word in it. It gives a little when you press it.
struct Bead: ButtonStyle {
    var width: CGFloat?, height: CGFloat = 42
    func makeBody(configuration: Configuration) -> some View { Shell(label: configuration.label, down: configuration.isPressed, width: width, height: height) }
    struct Shell<Label: View>: View {
        let label: Label, down: Bool, width: CGFloat?, height: CGFloat
        @Environment(\.isEnabled) private var on
        @State private var near = false
        var body: some View {
            label.lineLimit(1)
                .frame(maxWidth: width ?? .infinity)
                .frame(width: width, height: height)
                .drop(Capsule(style: .continuous), near: on && (near || down))
                .contentShape(Capsule(style: .continuous))
                .opacity(on ? 1 : 0.45)
                .scaleEffect(down ? 0.955 : 1)
                .animation(.spring(response: 0.26, dampingFraction: 0.6), value: down)
                .animation(.easeOut(duration: 0.14), value: near)
                .onHover { near = $0 }
        }
    }
}

struct Flick: ToggleStyle {
    @Environment(\.isEnabled) private var on
    func makeBody(configuration: Configuration) -> some View {
        Button { configuration.isOn.toggle() } label: {
            HStack {
                configuration.label
                Spacer(minLength: 0)
                Capsule().fill(configuration.isOn ? AnyShapeStyle(Look.drop) : AnyShapeStyle(Color.white.opacity(0.16))).frame(width: 46, height: 24)
                    .overlay(alignment: configuration.isOn ? .trailing : .leading) { Capsule().fill(configuration.isOn ? Color.black : Color.white).frame(width: 25, height: 18).padding(3) }
                    .animation(.spring(response: 0.28, dampingFraction: 0.72), value: configuration.isOn)
            }
            .contentShape(Rectangle())
            .opacity(on ? 1 : 0.5)
        }
        .buttonStyle(.plain)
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
        layer?.cornerRadius = Look.inner                                     // the moving picture is round on its own, in case nobody else cuts it
        layer?.cornerCurve = .continuous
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
