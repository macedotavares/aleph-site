function run(argv) {
  ObjC.import('CoreGraphics')
  const list = ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo($.kCGWindowListOptionAll, 0)))
  const pid = Number(argv[0])
  return JSON.stringify(list.filter(w => w.kCGWindowOwnerPID === pid && w.kCGWindowBounds.Width > 400).map(w => [w.kCGWindowNumber, w.kCGWindowBounds, w.kCGWindowIsOnscreen]))
}
