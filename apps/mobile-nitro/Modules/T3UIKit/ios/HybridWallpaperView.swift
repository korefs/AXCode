internal import Foundation
internal import ImageIO
internal import NitroModules
internal import NitroUIRenderer
internal import UIKit

final class HybridWallpaperView: HybridWallpaperViewSpec {
  typealias AllowedChildrenType = Never
  let view = WallpaperImageView(frame: .zero)
  let layoutNode = LayoutNode()
  var parentReference: (any HybridViewSpec)?
  var gestureRecognizers: [any HybridGestureRecognizerSpec] = []
  var source = "" {
    didSet { if source != oldValue { view.source = source } }
  }
}

// ImageIO decodes one frame at a time. The still beneath this view stays visible when playback stops.
final class WallpaperImageView: UIImageView {
  private var generation = 0
  var source = "" {
    didSet { refresh() }
  }

  override init(frame: CGRect) {
    super.init(frame: frame)
    clipsToBounds = true
    isUserInteractionEnabled = false
    for name in [
      UIApplication.didBecomeActiveNotification, UIApplication.willResignActiveNotification,
      UIAccessibility.reduceMotionStatusDidChangeNotification,
    ] {
      NotificationCenter.default.addObserver(self, selector: #selector(refresh), name: name, object: nil)
    }
  }

  required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    refresh()
  }

  @objc private func refresh() {
    generation += 1
    let current = generation
    image = nil
    guard window != nil, UIApplication.shared.applicationState == .active,
      !UIAccessibility.isReduceMotionEnabled else { return }
    let url: URL?
    if ["valley", "islands", "ridge", "starlight", "fireflies", "dunes", "beacon", "aurora"].contains(source) {
      contentMode = source == "aurora" ? .scaleAspectFill : .scaleAspectFit
      url = Bundle.main.url(forResource: source, withExtension: "gif", subdirectory: "landscapes")
    } else if source.hasPrefix("axcode-wallpaper-"), !source.contains("/") {
      contentMode = .scaleAspectFill
      url = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first?
        .appendingPathComponent("t3code").appendingPathComponent(source)
    } else {
      return
    }
    guard let url else { return }
    let options = [kCGImageAnimationLoopCount: Double.infinity] as CFDictionary
    CGAnimateImageAtURLWithBlock(url as CFURL, options) { [weak self] _, frame, stop in
      guard let self, self.generation == current else {
        stop.pointee = true
        return
      }
      self.image = UIImage(cgImage: frame)
    }
  }
}
