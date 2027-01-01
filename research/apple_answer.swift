import Foundation
import FoundationModels
@main struct M { static func main() async {
 guard #available(macOS 26.0,*) else {return}
 print("availability:",SystemLanguageModel.default.availability)
 guard case .available = SystemLanguageModel.default.availability else {return}
 let f=DateFormatter(); f.dateFormat="EEEE d MMMM yyyy HH:mm"
 let ins="Current local time: \(f.string(from:Date())) Melbourne (UTC+11). Answer in one short sentence."
 for q in ["how long until 5pm PST","how long until 5pm PST","what is 17.5% of 1240","how many days until 14 March 2027","72 fahrenheit in celsius","what is the capital of Burkina Faso","what does the HTTP status 418 mean"] {
  let s=LanguageModelSession(instructions:ins); let t=Date(); var first:Double?=nil; var out=""
  do { for try await p in s.streamResponse(to:q) { if first==nil {first=Date().timeIntervalSince(t)}; out=p.content }
   print(String(format:"%5.0fms first %5.0fms total",(first ?? 0)*1000,Date().timeIntervalSince(t)*1000),"|",q,"->",out)
  } catch {print(q,"ERR",error)}
 }}}
