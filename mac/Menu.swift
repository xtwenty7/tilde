//  The menu: one drop of glass with the wall showing through it, and white for whatever is up.

import AppKit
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

/// The round buttons at the bottom. There's no word on any of them, so pointing at one says what it does in the window at the top, and macOS says it to whoever can't see it.
enum Job: Hashable { case login, lock, hold, down, quit }

struct MenuView: View {
    @ObservedObject var tilde: Tilde
    @State private var near: Job?
    init(tilde: Tilde) { self.tilde = tilde }

    private var shown: String? { tilde.look ?? tilde.up }
    private var still: NSImage? { shown.flatMap { $0 == Store.yours ? tilde.poster : Look.stills[$0] } }
    private var title: String {
        if tilde.catching { return "let go" }
        if let near { return short(near) }
        guard let shown else { return "nothing up yet" }
        return Store.name(shown)
    }
    private var status: String {
        if tilde.catching { return "to hang it" }
        if let near { return state(near) }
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
            controls
        }
        .padding(Look.gap)
        .frame(width: 392)
        .foregroundColor(.white)
        .background(Backing())
        .background(Shade())
        .padding(Look.air)
        .onChange(of: tilde.open) { _ in near = nil }
    }

    private func pick(_ slug: String) { if slug != tilde.up { tilde.hang(slug) } }
    private func point(_ slug: String, _ on: Bool) { if on { tilde.look = slug } else if tilde.look == slug { tilde.look = nil } }

    /// A still, and light moving over it like it does over glass. It used to be a film. A still is lighter on your Mac, and it means your own video is only ever played in one place.
    private var window: some View {
        let shape = RoundedRectangle(cornerRadius: Look.inner, style: .continuous)
        return ZStack(alignment: .bottom) {
            Color.black
            if let still { Image(nsImage: still).resizable().aspectRatio(contentMode: .fill).frame(width: 376, height: 236).clipped().id(shown).transition(.opacity) }
            Sheen(on: tilde.open).allowsHitTesting(false)
            LinearGradient(stops: [.init(color: .clear, location: 0.46), .init(color: .black.opacity(0.82), location: 1)], startPoint: .top, endPoint: .bottom).allowsHitTesting(false)
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text(title).font(Look.display(24)).tracking(-0.4)
                Spacer(minLength: 0)
                Text(status).font(Look.text(13)).foregroundColor(Look.grey(0xd2d2d2)).layoutPriority(1)
            }
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .padding(EdgeInsets(top: 0, leading: 18, bottom: 13, trailing: 18))
        }
        .frame(width: 376, height: 236)
        .animation(.easeOut(duration: 0.16), value: shown)
        .clipShape(shape)
        .overlay(shape.strokeBorder(tilde.catching ? AnyShapeStyle(Color.white) : AnyShapeStyle(Look.rim), lineWidth: tilde.catching ? 3 : 1).allowsHitTesting(false))
        .accessibilityElement(children: .combine)
    }

    // MARK: the round ones

    private var controls: some View {
        HStack(spacing: 0) {
            ForEach(Lock.offered ? [Job.login, .lock, .hold, .down, .quit] : [.login, .hold, .down, .quit], id: \.self) { job in
                Button { press(job) } label: {
                    Image(systemName: symbol(job)).font(.system(size: 18, weight: .medium))
                        .overlay(alignment: .topTrailing) { if job == .login, tilde.forgot { Circle().fill(Look.warm).frame(width: 7, height: 7).offset(x: 9, y: -7) } }
                }
                .buttonStyle(Orb(lit: lit(job)))
                .disabled(!able(job))
                .onHover { on in if on { near = job } else if near == job { near = nil } }
                .help(name(job))
                .accessibilityLabel(name(job))
                .accessibilityValue(state(job))
                .accessibilityAddTraits(lit(job) ? .isSelected : [])
                .frame(maxWidth: .infinity)
            }
        }
        .padding(.vertical, 5)
    }
    private func symbol(_ job: Job) -> String {
        switch job {
        case .login: return "power"
        case .lock: return "lock.fill"
        case .hold: return tilde.held ? "play.fill" : "pause.fill"
        case .down: return "eject.fill"
        case .quit: return "xmark"
        }
    }
    private func name(_ job: Job) -> String {
        switch job {
        case .login: return !tilde.settled ? "move me to applications" : tilde.forgot ? "your mac switched this off" : "there when i log in"
        case .lock: return "alive on the lock screen"
        case .hold: return tilde.held ? "carry on" : "hold still"
        case .down: return "take it down"
        case .quit: return "quit"
        }
    }
    /// The same, short enough for the window at the top.
    private func short(_ job: Job) -> String {
        switch job {
        case .login: return !tilde.settled ? "move me" : tilde.forgot ? "switched off" : "when i log in"
        case .lock: return "on the lock screen"
        default: return name(job)
        }
    }
    private func state(_ job: Job) -> String {
        switch job {
        case .login: return !tilde.settled ? "to applications first" : tilde.login ? "on" : tilde.forgot ? "by your mac" : "off"
        case .lock: return tilde.locks ? "on" : "off"
        default: return ""
        }
    }
    private func lit(_ job: Job) -> Bool { job == .login ? tilde.login : job == .lock ? tilde.locks : false }
    private func able(_ job: Job) -> Bool {
        switch job {
        case .login: return tilde.settled
        case .hold, .down: return tilde.up != nil
        default: return true
        }
    }
    private func press(_ job: Job) {
        switch job {
        case .login: tilde.atLogin(!tilde.login)
        case .lock: tilde.onLock(!tilde.locks)
        case .hold: tilde.hold(!tilde.held)
        case .down: tilde.takeDown()
        case .quit: tilde.quit()
        }
    }
}

/// Two soft lights that drift, and a thin streak that crosses now and then, as if someone were tilting the pane. It only moves while the menu is open, and not at all if you've asked macOS for less motion.
struct Sheen: View {
    let on: Bool
    private let size = CGSize(width: 376, height: 236)
    private var moves: Bool { on && !Look.posing && !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion }

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: !moves)) { now in
            let t = moves ? now.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 3600) : 2.4
            ZStack {
                glow(.white.opacity(0.20), 210, x: 0.5 + 0.44 * sin(t * 0.37), y: 0.28 + 0.26 * cos(t * 0.29))
                glow(Look.grey(0x9fb6dc).opacity(0.24), 190, x: 0.5 - 0.46 * sin(t * 0.23 + 1), y: 0.62 + 0.30 * sin(t * 0.31))
                streak(at: (t / 8.5).truncatingRemainder(dividingBy: 1))
            }
            .frame(width: size.width, height: size.height)
        }
        .blendMode(.screen)
        .accessibilityHidden(true)
    }
    private func glow(_ colour: Color, _ reach: CGFloat, x: Double, y: Double) -> some View {
        RadialGradient(colors: [colour, .clear], center: .center, startRadius: 0, endRadius: reach)
            .frame(width: reach * 2, height: reach * 2)
            .position(x: size.width * CGFloat(x), y: size.height * CGFloat(y))
    }
    private func streak(at way: Double) -> some View {
        LinearGradient(stops: [.init(color: .clear, location: 0), .init(color: .white.opacity(0.05), location: 0.32), .init(color: .white.opacity(0.22), location: 0.5), .init(color: .white.opacity(0.05), location: 0.62), .init(color: .clear, location: 1)], startPoint: .leading, endPoint: .trailing)
            .frame(width: 120, height: size.height * 2)
            .rotationEffect(.degrees(20))
            .position(x: -150 + (size.width + 300) * CGFloat(way), y: size.height / 2)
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

/// Your own one: click to choose a video, or drop one anywhere on the menu. It also keeps the wallpapers above it apart from the buttons below.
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
                            Image(systemName: "plus").font(.system(size: 16, weight: .medium))
                        }
                        thumb.strokeBorder(Look.rim, lineWidth: 1)
                    }
                    .frame(width: 44, height: 44)
                    VStack(alignment: .leading, spacing: 2) {
                        Text("hang your own").font(Look.strong(15))
                        if let trouble = tilde.trouble { Text(trouble).font(Look.text(13.5)).foregroundColor(Look.warm) }
                    }
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                    Spacer(minLength: 0)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(Press())
            .help(tilde.poster != nil && tilde.up != Store.yours ? "hang the one you had" : "choose a video, or drop one on the ~")
            if tilde.poster != nil {
                Button { tilde.choose() } label: { Image(systemName: "arrow.triangle.2.circlepath").font(.system(size: 13.5, weight: .medium)) }
                    .buttonStyle(Orb(lit: false, size: 36))
                    .help("swap it for another")
                    .accessibilityLabel("swap it for another")
            }
        }
        .padding(.horizontal, 12)
        .frame(height: 66)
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

/// A round drop with a sign in it. It turns white when whatever it stands for is on, and gives a little when you press it.
struct Orb: ButtonStyle {
    let lit: Bool
    var size: CGFloat = 54
    func makeBody(configuration: Configuration) -> some View { Shell(label: configuration.label, down: configuration.isPressed, lit: lit, size: size) }
    struct Shell<Label: View>: View {
        let label: Label, down: Bool, lit: Bool, size: CGFloat
        @Environment(\.isEnabled) private var on
        @State private var near = false
        var body: some View {
            label.foregroundColor(lit ? .black : .white)
                .frame(width: size, height: size)
                .drop(Circle(), lit: lit, near: on && (near || down))
                .contentShape(Circle())
                .opacity(on ? 1 : 0.4)
                .scaleEffect(down ? 0.92 : 1)
                .animation(.spring(response: 0.26, dampingFraction: 0.6), value: down)
                .animation(.easeOut(duration: 0.14), value: near)
                .animation(.easeOut(duration: 0.18), value: lit)
                .onHover { near = $0 }
        }
    }
}
