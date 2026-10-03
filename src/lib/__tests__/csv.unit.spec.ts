import { toCsv } from "../csv"

describe("toCsv", () => {
  it("writes a BOM, a header row and CRLF line endings", () => {
    expect(toCsv(["Order", "Net"], [[1001, 180.5]])).toBe(
      "﻿Order,Net\r\n1001,180.5\r\n"
    )
  })

  it("quotes text containing commas, quotes or line breaks", () => {
    expect(toCsv(["Client"], [['Green, "Office"\nKft.']])).toBe(
      '﻿Client\r\n"Green, ""Office""\nKft."\r\n'
    )
  })

  it("writes empty cells for missing values", () => {
    expect(toCsv(["A", "B"], [[null, undefined]])).toBe("﻿A,B\r\n,\r\n")
  })

  it("defuses text that spreadsheets would run as a formula", () => {
    expect(toCsv(["Client"], [["=HYPERLINK(1)"], ["+1"], ["@x"], ["-x"]])).toBe(
      "﻿Client\r\n'=HYPERLINK(1)\r\n'+1\r\n'@x\r\n'-x\r\n"
    )
  })

  it("leaves negative numbers alone", () => {
    expect(toCsv(["Amount"], [[-10]])).toBe("﻿Amount\r\n-10\r\n")
  })
})
