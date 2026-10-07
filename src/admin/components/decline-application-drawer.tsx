import { Button, Drawer, Label, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../lib/client"
import { errorMessage } from "../lib/format"

/** Asks the owner why before an application is declined. The reason stays internal. */
export const DeclineApplicationDrawer = ({
  applicationId,
  name,
  open,
  onOpenChange,
}: {
  applicationId: string
  name: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) => {
  const queryClient = useQueryClient()
  const [reason, setReason] = useState("")

  const decline = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/sales-commission/applications/${applicationId}/decline`, {
        method: "POST",
        body: { reason: reason.trim() },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["applications"] })
      queryClient.invalidateQueries({ queryKey: ["application", applicationId] })
      toast.success("Application declined")
      setReason("")
      onOpenChange(false)
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <Drawer.Content>
        <Drawer.Header>
          <Drawer.Title>Decline {name}</Drawer.Title>
        </Drawer.Header>
        <Drawer.Body className="flex flex-col gap-y-4 overflow-auto p-4">
          <Text size="small" className="text-ui-fg-subtle">
            {name} and the rep who invited them are emailed that the
            application was not approved. They are not told why; your reason
            stays here for your records.
          </Text>
          <div className="flex flex-col gap-y-2">
            <Label htmlFor="decline-reason">Reason (only you see it)</Label>
            <Textarea
              id="decline-reason"
              rows={4}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </Drawer.Body>
        <Drawer.Footer>
          <Drawer.Close asChild>
            <Button size="small" variant="secondary" disabled={decline.isPending}>
              Cancel
            </Button>
          </Drawer.Close>
          <Button
            size="small"
            variant="danger"
            disabled={!reason.trim()}
            isLoading={decline.isPending}
            onClick={() => decline.mutate()}
          >
            Decline application
          </Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
