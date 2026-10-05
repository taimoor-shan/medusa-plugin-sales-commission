import { sdk } from "./client"

/**
 * Downloads a file from an admin route. A non-JSON `accept` header makes the
 * SDK return the raw response while still sending the session credentials.
 */
export const downloadFile = async (
  path: string,
  accept: string,
  fallbackName: string
) => {
  const response = await sdk.client.fetch<Response>(path, {
    headers: { accept },
  })
  const blob = await response.blob()
  const disposition = response.headers.get("content-disposition") ?? ""
  const fileName = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallbackName

  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

/** A File's content as base64, without the data-URL prefix. */
export const readAsBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "")
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
