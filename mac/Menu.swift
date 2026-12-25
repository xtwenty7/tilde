//  The menu, drawn like the site: black, thin silver edges, one piece of bright chrome.

import AppKit
import AVFoundation
import CoreText
import SwiftUI

// MARK: - Colours, letters and metal

enum Look {
    static let fonts = ["TildeText-Regular", "TildeTextStrong-Regular", "TildeDisplay-Regular"]
    static func loadFonts() {
        for font in fonts { if let file = Bundle.main.url(forResource: font, withExtension: "ttf", subdirectory: "fonts") { CTFontManagerRegisterFontsForURL(file as CFURL, .process, nil) } }
    }
    static func text(_ size: CGFloat) -> Font { .custom(fonts[0], fixedSize: size) }
    static func strong(_ size: CGFloat) -> Font { .custom(fonts[1], fixedSize: size) }
    static func display(_ size: CGFloat) -> Font { .custom(fonts[2], fixedSize: size) }

    static func grey(_ hex: UInt32) -> Color { Color(.sRGB, red: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255, opacity: 1) }
    static let silver = grey(0xdde0e8), soft = grey(0xa6a7b0), quiet = grey(0x8b8d98), ink = grey(0x0a0b0e), warm = grey(0xe8a878)
    static let line = Color.white.opacity(0.11), edge = Color.white.opacity(0.19)

    private static func metal(_ stops: [(UInt32, CGFloat)], _ from: UnitPoint, _ to: UnitPoint) -> LinearGradient {
        LinearGradient(stops: stops.map { Gradient.Stop(color: grey($0.0), location: $0.1) }, startPoint: from, endPoint: to)
    }
    static let chrome = metal([(0xffffff, 0), (0xb9bfcb, 0.14), (0x4a4d57, 0.34), (0x23252b, 0.5), (0x7d838f, 0.68), (0xeef0f5, 0.84), (0x6b707c, 1)], UnitPoint(x: 0.16, y: -0.09), UnitPoint(x: 0.84, y: 1.09))
    static let glass = metal([(0x1d1e23, 0), (0x0b0b0d, 0.46), (0x050506, 1)], UnitPoint(x: 0.34, y: -0.09), UnitPoint(x: 0.66, y: 1.09))
    static let steel = metal([(0xffffff, 0), (0xeceff4, 0.34), (0xc3c9d5, 0.49), (0xaab2c0, 0.51), (0xd4dae4, 0.72), (0xf4f6fa, 1)], .top, .bottom)
    static let drawn = metal([(0xffffff, 0), (0x8d95a5, 1)], UnitPoint(x: 0.17, y: 0.08), UnitPoint(x: 0.83, y: 0.96))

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
            window.padding(10)
            VStack(spacing: 16) {
                ForEach(rows.indices, id: \.self) { row in
                    HStack(spacing: 0) {
                        ForEach(rows[row], id: \.slug) { piece in
                            Tile(piece: piece, up: piece.slug == tilde.up, pick: { pick(piece.slug) }, point: { point(piece.slug, $0) }).frame(maxWidth: .infinity)
                        }
                    }
                }
            }
            .padding(EdgeInsets(top: 10, leading: 14, bottom: 22, trailing: 14))
            rule
            OwnRow(tilde: tilde, point: { point(Store.yours, $0) }).padding(EdgeInsets(top: 8, leading: 10, bottom: 8, trailing: 10))
            rule
            feet.padding(EdgeInsets(top: 6, leading: 24, bottom: 14, trailing: 24))
        }
        .frame(width: 392)
        .foregroundColor(.white)
        .background(RoundedRectangle(cornerRadius: 28, style: .continuous).fill(Color.black))
        .overlay(RoundedRectangle(cornerRadius: 28, style: .continuous).strokeBorder(Look.edge, lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 28, style: .continuous))
    }

    private func pick(_ slug: String) { if slug != tilde.up { tilde.hang(slug) } }
    private func point(_ slug: String, _ on: Bool) { if on { tilde.look = slug } else if tilde.look == slug { tilde.look = nil } }
    private var rule: some View { Look.line.frame(height: 1).padding(.horizontal, 18) }

    private var window: some View {
        ZStack(alignment: .bottom) {
            Color.black
            if let still { Image(nsImage: still).resizable().aspectRatio(contentMode: .fill).frame(width: 372, height: 234).clipped().id(shown).transition(.opacity) }
            Peephole(slug: shown, take: tilde.takes, moving: tilde.open && !tilde.resting && !(tilde.held && shown == tilde.up))
            LinearGradient(stops: [.init(color: .clear, location: 0.5), .init(color: .black.opacity(0.88), location: 0.92)], startPoint: .top, endPoint: .bottom).allowsHitTesting(false)
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text(title).font(Look.display(23)).tracking(-0.7)
                Spacer(minLength: 0)
                Text(status).font(Look.text(13)).foregroundColor(Look.grey(0xb9bac3))
            }
            .lineLimit(1)
            .padding(EdgeInsets(top: 0, leading: 18, bottom: 14, trailing: 18))
        }
        .frame(width: 372, height: 234)
        .animation(.easeOut(duration: 0.16), value: shown)
        .clipShape(RoundedRectangle(cornerRadius: 19, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 19, style: .continuous).strokeBorder(Color.white.opacity(tilde.catching ? 0.9 : 0.18), lineWidth: 1))
        .accessibilityElement(children: .combine)
    }

    private var feet: some View {
        VStack(spacing: 0) {
            Toggle(tilde.settled ? "there when i log in" : "move me to applications first", isOn: Binding(get: { tilde.login }, set: { tilde.atLogin($0) }))
                .toggleStyle(Flick()).disabled(!tilde.settled).frame(height: 42)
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
        .foregroundColor(Look.silver)
    }
}

/// One wallpaper. The one that's up is the bright one.
struct Tile: View {
    let piece: Piece, up: Bool, pick: () -> Void, point: (Bool) -> Void
    @State private var near = false
    private func block(_ radius: CGFloat) -> RoundedRectangle { RoundedRectangle(cornerRadius: radius, style: .continuous) }

    var body: some View {
        Button(action: pick) {
            ZStack {
                block(19).fill(Look.chrome)
                block(16).fill(up ? Look.steel : Look.glass).padding(3)
                block(16).strokeBorder(LinearGradient(colors: [.white.opacity(up ? 1 : 0.22), .clear], startPoint: .top, endPoint: .center), lineWidth: 1).padding(3)
                if let icon = Look.icons[piece.slug] {
                    Image(nsImage: icon).renderingMode(.template).resizable().frame(width: 30, height: 30)
                        .foregroundStyle(up ? AnyShapeStyle(Look.ink) : AnyShapeStyle(Look.drawn))
                }
            }
            .frame(width: 68, height: 68)
            .contentShape(block(19))
        }
        .buttonStyle(Press())
        .offset(y: near ? -3 : 0)
        .animation(.spring(response: 0.26, dampingFraction: 0.62), value: near)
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
    private var frame: RoundedRectangle { RoundedRectangle(cornerRadius: 13, style: .continuous) }

    var body: some View {
        HStack(spacing: 14) {
            Button { if tilde.poster != nil, tilde.up != Store.yours { tilde.hang(Store.yours) } else { tilde.choose() } } label: {
                HStack(spacing: 14) {
                    ZStack {
                        if let poster = tilde.poster {
                            Image(nsImage: poster).resizable().aspectRatio(contentMode: .fill).frame(width: 46, height: 46).clipShape(frame)
                            frame.strokeBorder(Color.white.opacity(0.25), lineWidth: 1)
                        } else {
                            frame.strokeBorder(Color.white.opacity(tilde.catching ? 0.9 : 0.33), style: StrokeStyle(lineWidth: 1.5, dash: [4, 3]))
                            Image(systemName: "plus").font(.system(size: 15, weight: .regular)).foregroundColor(Look.silver)
                        }
                    }
                    .frame(width: 46, height: 46)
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
        .padding(EdgeInsets(top: 9, leading: 14, bottom: 9, trailing: 14))
        .background(RoundedRectangle(cornerRadius: 15, style: .continuous).fill(Color.white.opacity(near ? 0.05 : 0)))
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
                Capsule().fill(configuration.isOn ? Look.quiet : Color.white.opacity(0.14)).frame(width: 42, height: 25)
                    .overlay(alignment: configuration.isOn ? .trailing : .leading) { Circle().fill(configuration.isOn ? Look.ink : Look.soft).frame(width: 19, height: 19).padding(3) }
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
    private var slug: String?, take = 0, moving = false, wait: Task<Void, Never>?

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
        loop?.disableLooping()
        player?.pause()
        picture?.removeFromSuperlayer()
        (player, loop, picture) = (nil, nil, nil)
    }
}
