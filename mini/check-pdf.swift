import Foundation
import PDFKit

guard CommandLine.arguments.count == 2,
      let pdf = PDFDocument(url: URL(fileURLWithPath: CommandLine.arguments[1])),
      pdf.pageCount > 0,
      let text = pdf.string,
      text.contains("عقد"),
      text.contains("أمينة"),
      text.contains("CONTRAT-") else {
    fputs("FAIL PDF arabe\n", stderr)
    exit(1)
}
print("PASS PDF arabe : \(pdf.pageCount) page(s)")
