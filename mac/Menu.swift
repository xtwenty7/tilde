//  The menu: one sheet of glass with the wall showing through it, round drops on it, and white for whatever is up or on.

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
    /// Four columns, and everything keeps to them: four drops and the three gaps between them are as wide as the picture and as "hang your own".
    static let drop4: CGFloat = 58, gap: CGFloat = 10, wide: CGFloat = 4 * 58 + 3 * 10, tall: CGFloat = 148
    /// The picture is as round as a drop, and the sheet is rounder by exactly the gap round them, so in every corner the curves run side by side.
    static let round: CGFloat = 29, sheet: CGFloat = 29 + 10
    /// Clear space round the sheet, for its shadow to fall in. macOS would cut the shadow from the window, which is square.
    static let air = EdgeInsets(top: 14, leading: 40, bottom: 52, trailing: 40)
    static let posing = CommandLine.arguments.contains("--draw")             // glass can't be photographed from inside, so the pictures get a plain dark sheet

    /// The ~ for the menu bar, with a comb and a beak: the same line as ever, and a hen. A template, so macOS colours it to suit the bar.
    /// It's a simpler cut than the app's icon. This small, the comb needs a hairline gap under it, or it all runs together.
    static let mark: NSImage = {
        let picture = NSImage(size: NSSize(width: 20, height: 20), flipped: true) { _ in
            guard let pen = NSGraphicsContext.current else { return false }
            let fit = NSAffineTransform()                                       // the drawing sits in a 32-point circle, so crop to the 23 that hold her
            fit.scale(by: 20.0 / 23.0)
            fit.translateX(by: -3.4, yBy: -3.4)
            fit.concat()
            let line = NSBezierPath()
            line.move(to: NSPoint(x: 7.8, y: 18.6))
            line.curve(to: NSPoint(x: 16, y: 16), controlPoint1: NSPoint(x: 9.5, y: 13.6), controlPoint2: NSPoint(x: 12.9, y: 13))
            line.curve(to: NSPoint(x: 24.2, y: 13.4), controlPoint1: NSPoint(x: 19.1, y: 19), controlPoint2: NSPoint(x: 22.5, y: 18.4))
            line.lineCapStyle = .round
            let beak = NSBezierPath()
            beak.move(to: NSPoint(x: 11.03, y: 13.05))
            beak.curve(to: NSPoint(x: 4.4, y: 16), controlPoint1: NSPoint(x: 8.52, y: 13.74), controlPoint2: NSPoint(x: 5.15, y: 14.75))
            beak.curve(to: NSPoint(x: 7.63, y: 15.86), controlPoint1: NSPoint(x: 5.57, y: 15.87), controlPoint2: NSPoint(x: 6.65, y: 15.83))
            beak.line(to: NSPoint(x: 8.74, y: 16.53))
            beak.line(to: NSPoint(x: 11.38, y: 14.3))
            beak.close()
            beak.lineJoinStyle = .round
            func dot(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) { NSBezierPath(ovalIn: NSRect(x: x - r, y: y - r, width: 2 * r, height: 2 * r)).fill() }
            func body(_ extra: CGFloat) { line.lineWidth = 2.9 + extra; line.stroke(); beak.lineWidth = 0.3 + extra; beak.stroke(); beak.fill() }
            pen.cgContext.beginTransparencyLayer(auxiliaryInfo: nil)            // so rubbing out only touches the drawing, and never what's behind it
            NSColor.black.set()
            dot(9.2, 11.3, 1.6); dot(11.9, 9.9, 2); dot(14.8, 11.2, 1.65)       // the comb
            pen.compositingOperation = .clear; body(1)                          // the gap under it
            pen.compositingOperation = .sourceOver; body(0)
            pen.compositingOperation = .clear; dot(10.6, 14.6, 0.95)            // her eye
            pen.compositingOperation = .sourceOver
            pen.cgContext.endTransparencyLayer()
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
        return tilde.resting ? "saving battery" : "on your wall"
    }
    private var rows: [[Piece]] { stride(from: 0, to: Store.pieces.count, by: 4).map { Array(Store.pieces[$0..<min($0 + 4, Store.pieces.count)]) } }

    var body: some View {
        VStack(spacing: Look.gap) {
            window.overlay(alignment: .topTrailing) { if Lock.offered, tilde.up != nil { round(.hold, size: 31, ground: .picture).padding(9) } }
            ForEach(rows.indices, id: \.self) { row in
                HStack(spacing: Look.gap) {
                    ForEach(rows[row], id: \.slug) { piece in
                        Tile(piece: piece, up: piece.slug == tilde.up, pick: { pick(piece.slug) }, point: { point(piece.slug, $0) })
                    }
                }
            }
            OwnRow(tilde: tilde, point: { point(Store.yours, $0) })
            HStack(spacing: Look.gap) { ForEach(row, id: \.self) { round($0, size: Look.drop4, ground: .sheet) } }
        }
        .frame(width: Look.wide)
        .padding(Look.gap)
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
        let shape = RoundedRectangle(cornerRadius: Look.round, style: .continuous)
        return ZStack(alignment: .bottom) {
            Color.black
            if let still { Image(nsImage: still).resizable().aspectRatio(contentMode: .fill).frame(width: Look.wide, height: Look.tall).clipped().id(shown).transition(.opacity) }
            Sheen(on: tilde.open).allowsHitTesting(false)
            LinearGradient(stops: [.init(color: .clear, location: 0.46), .init(color: .black.opacity(0.82), location: 1)], startPoint: .top, endPoint: .bottom).allowsHitTesting(false)
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Text(title).font(Look.display(19)).tracking(-0.3)
                Spacer(minLength: 0)
                Text(status).font(Look.text(11.5)).foregroundColor(Look.grey(0xd2d2d2)).layoutPriority(1)
            }
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .padding(EdgeInsets(top: 0, leading: 17, bottom: 12, trailing: 17))
        }
        .frame(width: Look.wide, height: Look.tall)
        .animation(.easeOut(duration: 0.16), value: shown)
        .clipShape(shape)
        .overlay(shape.strokeBorder(tilde.catching ? AnyShapeStyle(Color.white) : AnyShapeStyle(Look.rim), lineWidth: tilde.catching ? 3 : 1).allowsHitTesting(false))
        .accessibilityElement(children: .combine)
    }

    // MARK: the round ones

    /// Holding still is something you do to the picture, so it's on the picture. Where there's no lock screen to switch on (macOS 13, and 27 and later) it takes that place in the row, and the row stays full.
    private var row: [Job] { [.login, Lock.offered ? .lock : .hold, .down, .quit] }
    private func round(_ job: Job, size: CGFloat, ground: Ground) -> some View {
        Button { press(job) } label: {
            Image(systemName: symbol(job)).font(.system(size: size * 0.32, weight: .medium))
                .overlay(alignment: .topTrailing) { if job == .login, tilde.forgot { Circle().fill(Look.warm).frame(width: 6, height: 6).offset(x: 8, y: -6) } }
        }
        .buttonStyle(Orb(lit: lit(job), size: size, ground: ground))
        .disabled(!able(job))
        .onHover { on in if on { near = job } else if near == job { near = nil } }
        .help(name(job))
        .accessibilityLabel(name(job))
        .accessibilityValue(state(job))
        .accessibilityAddTraits(lit(job) ? .isSelected : [])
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
    private let size = CGSize(width: Look.wide, height: Look.tall)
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
                    Image(nsImage: icon).renderingMode(.template).resizable().frame(width: 25, height: 25).foregroundColor(up ? Color.black : Color.white)
                }
            }
            .frame(width: Look.drop4, height: Look.drop4)
            .drop(Look.drop4 / 2, lit: up, near: near)
            .contentShape(Circle())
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
        HStack(spacing: 10) {
            Button { if tilde.poster != nil, tilde.up != Store.yours { tilde.hang(Store.yours) } else { tilde.choose() } } label: {
                HStack(spacing: 10) {
                    ZStack {
                        if let poster = tilde.poster {
                            Image(nsImage: poster).resizable().aspectRatio(contentMode: .fill).frame(width: 36, height: 36).clipShape(Circle())
                        } else {
                            Circle().fill(Color.white.opacity(tilde.catching ? 0.38 : 0.17))
                            Image(systemName: "plus").font(.system(size: 13.5, weight: .medium))
                        }
                        Circle().strokeBorder(Look.rim, lineWidth: 1).opacity(tilde.poster == nil ? 0 : 1)
                    }
                    .frame(width: 36, height: 36)
                    VStack(alignment: .leading, spacing: 0.5) {
                        Text("hang your own").font(Look.strong(13))
                        Text(tilde.trouble ?? "any video, or a snap").font(Look.text(11.5)).foregroundColor(tilde.trouble == nil ? Look.grey(0xececec) : Look.warm).lineLimit(tilde.trouble == nil ? 1 : 2)
                    }
                    .lineLimit(1)
                    .minimumScaleFactor(0.75)
                    Spacer(minLength: 0)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(Press())
            .help(tilde.poster != nil && tilde.up != Store.yours ? "hang the one you had" : "choose a video, or drop one on the ~")
            if tilde.poster != nil {
                Button { tilde.choose() } label: { Image(systemName: "arrow.triangle.2.circlepath").font(.system(size: 11.5, weight: .medium)) }
                    .buttonStyle(Orb(lit: false, size: 30, ground: .sheet))
                    .help("swap it for another")
                    .accessibilityLabel("swap it for another")
            }
        }
        .padding(EdgeInsets(top: 0, leading: 8, bottom: 0, trailing: 11))
        .frame(height: 52)
        .drop(26, near: near, on: .well)
        .animation(.easeOut(duration: 0.14), value: near)
        .onHover { near = $0; if tilde.poster != nil { point($0) } }
    }
}

// MARK: - Small parts

/// The sheet itself. On macOS 26 it's Apple's own Liquid Glass, which bends what's behind it. Before that, the frosted kind every Mac has.
/// It's the clear kind of glass. The regular kind darkens itself until hardly any wall comes through, and no tint changes that. The clear kind doesn't darken at all, so there's a layer of shade on it, or white signs would be lost over a white window.
struct Backing: View {
    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Look.sheet, style: .continuous)
        ZStack {
            if Look.posing { shape.fill(Look.grey(0x15161a)) } else { Pour() }
            if Backing.liquid { shape.fill(Color.black.opacity(0.45)) } else { shape.strokeBorder(Look.rim, lineWidth: 1) }
        }
        .allowsHitTesting(false)
    }
    static var liquid: Bool { if #available(macOS 26.0, *) { return !Look.posing } else { return false } }
}
/// The sheet's shadow without the sheet: whatever would fall underneath is cut away, or it would show through the glass.
struct Shade: View {
    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Look.sheet, style: .continuous)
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
            glass.style = .clear
            glass.cornerRadius = Look.sheet
            return glass
        }
        let frost = NSVisualEffectView(), side = Look.sheet * 2 + 1
        frost.material = .hudWindow
        frost.blendingMode = .behindWindow
        frost.state = .active
        let mask = NSImage(size: NSSize(width: side, height: side), flipped: false) { NSBezierPath(roundedRect: $0, xRadius: Look.sheet, yRadius: Look.sheet).fill(); return true }
        mask.capInsets = NSEdgeInsets(top: Look.sheet, left: Look.sheet, bottom: Look.sheet, right: Look.sheet)
        mask.resizingMode = .stretch
        frost.maskImage = mask
        return frost
    }
    func updateNSView(_ view: NSView, context: Context) {}
}

/// What a drop lies on: the sheet, or the picture. A well is sunk into the sheet instead, and darker, because the only small words are in it.
enum Ground { case sheet, well, picture }

/// A drop, lit along its edge: a little clearer than the sheet, or a little darker than the picture. The one that's up, or on, is solid light.
/// It isn't made of glass itself. Glass on glass turns to mud.
struct Drop: ViewModifier {
    let round: CGFloat, lit: Bool, near: Bool, ground: Ground
    private var fill: Color {
        switch ground {
        case .sheet: return .white.opacity(near ? 0.17 : 0.07)
        case .well: return .black.opacity(near ? 0.12 : 0.28)
        case .picture: return .black.opacity(near ? 0.62 : 0.42)
        }
    }
    func body(content: Content) -> some View {
        let shape = RoundedRectangle(cornerRadius: round, style: .circular)
        content
            .shadow(color: .black.opacity(lit ? 0 : 0.4), radius: 3)         // so a white sign keeps its edge when it's bright behind the sheet
            .background(shape.fill(lit ? AnyShapeStyle(Look.drop) : AnyShapeStyle(fill)))
            .overlay(shape.strokeBorder(Look.rim, lineWidth: 1).opacity(lit ? 0 : 1).allowsHitTesting(false))
    }
}
extension View { func drop(_ round: CGFloat, lit: Bool = false, near: Bool = false, on ground: Ground = .sheet) -> some View { modifier(Drop(round: round, lit: lit, near: near, ground: ground)) } }

struct Press: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View { configuration.label.scaleEffect(configuration.isPressed ? 0.965 : 1).animation(.spring(response: 0.26, dampingFraction: 0.6), value: configuration.isPressed) }
}

/// A round drop with a sign in it. It turns white when whatever it stands for is on, and gives a little when you press it.
struct Orb: ButtonStyle {
    let lit: Bool, size: CGFloat, ground: Ground
    func makeBody(configuration: Configuration) -> some View { Shell(label: configuration.label, down: configuration.isPressed, lit: lit, size: size, ground: ground) }
    struct Shell<Label: View>: View {
        let label: Label, down: Bool, lit: Bool, size: CGFloat, ground: Ground
        @Environment(\.isEnabled) private var on
        @State private var near = false
        var body: some View {
            label.foregroundColor(lit ? .black : .white)
                .frame(width: size, height: size)
                .drop(size / 2, lit: lit, near: on && (near || down), on: ground)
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
