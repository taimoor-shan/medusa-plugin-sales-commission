import { ArrowDownTray, ArrowUpTray } from "@medusajs/icons"
import {
  Button,
  Container,
  Heading,
  IconButton,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useRef } from "react"
import { sdk } from "../lib/client"
import { downloadFile, readAsBase64 } from "../lib/download"
import { errorMessage, formatDate, formatSize } from "../lib/format"
import { Contract } from "../lib/types"
import { Loading } from "./loading"

const ACCEPTED = ["application/pdf", "image/jpeg", "image/png"]
const MAX_BYTES = 10 * 1024 * 1024

export const ContractsSection = ({ repId }: { repId: string }) => {
  const input = useRef<HTMLInputElement>(null)
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ["sales-rep-contracts", repId],
    queryFn: () =>
      sdk.client.fetch<{ contracts: Contract[] }>(
        `/admin/sales-reps/${repId}/contracts`
      ),
  })

  const upload = useMutation({
    mutationFn: async (file: File) =>
      sdk.client.fetch(`/admin/sales-reps/${repId}/contracts`, {
        method: "POST",
        body: {
          file_name: file.name,
          mime_type: file.type,
          content_base64: await readAsBase64(file),
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sales-rep-contracts", repId] })
      toast.success("Contract uploaded")
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const onFile = (file?: File) => {
    if (!file) {
      return
    }
    if (!ACCEPTED.includes(file.type)) {
      return toast.error("Upload a PDF, JPEG or PNG file")
    }
    if (file.size > MAX_BYTES) {
      return toast.error("Contracts can be at most 10 MB")
    }
    upload.mutate(file)
  }

  const download = (contract: Contract) =>
    downloadFile(
      `/admin/sales-reps/${repId}/contracts/${contract.id}/download`,
      contract.mime_type,
      contract.file_name
    ).catch((error) => toast.error(errorMessage(error)))

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Contracts</Heading>
        <Button
          size="small"
          variant="secondary"
          isLoading={upload.isPending}
          onClick={() => input.current?.click()}
        >
          <ArrowUpTray />
          Upload
        </Button>
        <input
          ref={input}
          type="file"
          accept={ACCEPTED.join(",")}
          className="hidden"
          onChange={(e) => {
            onFile(e.target.files?.[0])
            e.target.value = ""
          }}
        />
      </div>
      <div className="flex flex-col gap-y-2 px-6 py-4">
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          Stored privately; only admins can download them.
        </Text>
        {isLoading ? (
          <Loading />
        ) : !data?.contracts.length ? (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            No contract uploaded yet.
          </Text>
        ) : (
          data.contracts.map((contract) => (
            <div key={contract.id} className="flex items-center justify-between gap-x-2">
              <div className="flex min-w-0 flex-col">
                <Text size="small" leading="compact" weight="plus" className="truncate">
                  {contract.file_name}
                </Text>
                <Text size="small" leading="compact" className="text-ui-fg-subtle">
                  {formatDate(contract.created_at)} · {formatSize(contract.size_bytes)}
                </Text>
              </div>
              <IconButton
                size="small"
                variant="transparent"
                onClick={() => download(contract)}
              >
                <ArrowDownTray />
              </IconButton>
            </div>
          ))
        )}
      </div>
    </Container>
  )
}
