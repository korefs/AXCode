package com.margelo.nitro.app.t3uikit

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Canvas
import android.graphics.ImageDecoder
import android.graphics.drawable.Animatable
import android.graphics.drawable.AnimatedImageDrawable
import android.os.Build
import android.os.SystemClock
import android.widget.ImageView
import com.margelo.nitro.renderer.AndroidHost
import com.margelo.nitro.renderer.NativeView
import com.margelo.nitro.renderer.ViewOperations
import com.margelo.nitro.renderer.ViewState
import java.io.File
import java.util.concurrent.Executors

class HybridWallpaperView private constructor(
  private val host: WallpaperImageView,
  override val nativeState: ViewState,
) : HybridWallpaperViewSpec(), NativeView, ViewOperations by nativeState {
  override var source: String
    get() = host.source
    set(value) { host.source = value }

  init { nativeState.bind(this) }

  companion object : HybridWallpaperViewSpec.Companion {
    override fun constructor(): HybridWallpaperView {
      val host = WallpaperImageView(AndroidHost.context)
      return HybridWallpaperView(host, ViewState(host))
    }
  }
}

@Suppress("DEPRECATION") // Android 8 uses Movie. AnimatedImageDrawable starts at API 28.
private class WallpaperImageView(context: Context) : ImageView(context) {
  companion object {
    private val worker = Executors.newSingleThreadExecutor()
    private val presets = setOf(
      "valley", "islands", "ridge", "starlight", "fireflies", "dunes", "beacon", "aurora"
    )
  }
  private var revision = 0
  private var legacy: android.graphics.Movie? = null
  var source = ""
    set(value) {
      if (value == field) return
      field = value
      refresh()
    }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    refresh()
  }

  override fun onDetachedFromWindow() {
    clearPlayback()
    super.onDetachedFromWindow()
  }

  override fun onWindowVisibilityChanged(visibility: Int) {
    super.onWindowVisibilityChanged(visibility)
    if (visibility == VISIBLE) refresh() else clearPlayback()
  }

  private fun clearPlayback() {
    revision++
    legacy = null
    (drawable as? Animatable)?.stop()
    setImageDrawable(null)
    invalidate()
  }

  override fun onDraw(canvas: Canvas) {
    val movie = legacy ?: return super.onDraw(canvas)
    if (!isShown || !ValueAnimator.areAnimatorsEnabled()) return
    val sx = width.toFloat() / movie.width()
    val sy = height.toFloat() / movie.height()
    val scale = if (scaleType == ScaleType.FIT_CENTER) minOf(sx, sy) else maxOf(sx, sy)
    val saved = canvas.save()
    canvas.translate((width - scale * movie.width()) / 2, (height - scale * movie.height()) / 2)
    canvas.scale(scale, scale)
    movie.setTime((SystemClock.uptimeMillis() % movie.duration()).toInt())
    movie.draw(canvas, 0f, 0f)
    canvas.restoreToCount(saved)
    postInvalidateDelayed(100L)
  }

  private fun refresh() {
    clearPlayback()
    if (!isAttachedToWindow || windowVisibility != VISIBLE || source.isEmpty() ||
      !ValueAnimator.areAnimatorsEnabled()) return
    val job = revision
    val name = source
    val bundled = name in presets
    if (!bundled && (!name.startsWith("axcode-wallpaper-") || name.contains('/'))) return
    scaleType = if (bundled && name != "aurora") ScaleType.FIT_CENTER else ScaleType.CENTER_CROP
    worker.execute {
      if (Build.VERSION.SDK_INT < 28) {
        val movie = runCatching {
          val stream = if (bundled) context.assets.open("$name.gif")
            else File(context.cacheDir, "t3code/$name").inputStream()
          stream.use { android.graphics.Movie.decodeStream(it) }
        }.getOrNull() ?: return@execute
        if (movie.duration() <= 0 || movie.width() <= 0 || movie.height() <= 0) return@execute
        post {
          if (job != revision || !isAttachedToWindow) return@post
          setLayerType(LAYER_TYPE_SOFTWARE, null)
          legacy = movie
          invalidate()
        }
        return@execute
      }
      val animation = runCatching {
        val input = if (bundled) ImageDecoder.createSource(context.assets, "$name.gif")
          else ImageDecoder.createSource(File(context.cacheDir, "t3code/$name"))
        ImageDecoder.decodeDrawable(input) as? AnimatedImageDrawable
      }.getOrNull() ?: return@execute
      post {
        if (job != revision || !isAttachedToWindow) return@post
        setImageDrawable(animation)
        animation.repeatCount = AnimatedImageDrawable.REPEAT_INFINITE
        animation.start()
      }
    }
  }
}
