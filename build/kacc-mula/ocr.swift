import Vision
import AppKit
import Foundation
let dir = CommandLine.arguments[1]
let files = try! FileManager.default.contentsOfDirectory(atPath: dir).filter { $0.hasSuffix(".jpg") }.sorted()
var out: [String: [String]] = [:]
for f in files {
  let req = VNRecognizeTextRequest()
  req.recognitionLevel = .accurate
  req.recognitionLanguages = ["th-TH"]
  req.usesLanguageCorrection = false
  guard let img = NSImage(contentsOfFile: dir + "/" + f) else { continue }
  var r = CGRect(origin: .zero, size: img.size)
  guard let cg = img.cgImage(forProposedRect: &r, context: nil, hints: nil) else { continue }
  try? VNImageRequestHandler(cgImage: cg).perform([req])
  // each line with its left edge (x, 0-1000) so indents and the sutta number column can be told apart
  out[f] = (req.results ?? []).map { o in String(format: "%03d|", Int(o.boundingBox.minX * 1000)) + (o.topCandidates(1).first?.string ?? "") }
}
let data = try! JSONSerialization.data(withJSONObject: out, options: [.sortedKeys])
FileManager.default.createFile(atPath: CommandLine.arguments[2], contents: data)
print(out.count, "pages")
