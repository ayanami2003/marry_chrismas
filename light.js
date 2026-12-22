import * as T from './lib/three.mjs'
// Keep the drawing buffer premultiplied when compositing over live video.
// RGB and alpha must each accumulate source coverage exactly once.
export const glowBlend={
 blending:T.CustomBlending,
 blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,
 blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor
}
