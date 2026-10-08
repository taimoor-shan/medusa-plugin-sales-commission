import { Button, Container, Heading, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useNavigate } from "react-router-dom"
import { sdk } from "../lib/client"
import { errorMessage } from "../lib/format"
import { RepDeletionCheck, SalesRep } from "../lib/types"

/**
 * Deleting a rep is for one who was created by mistake or for a test: it is
 * refused while they have money on record, current clients or recruits. The
 * reasons come from the server, which checks the same again when deleting.
 */
export const DeleteSection = ({ rep }: { rep: SalesRep }) => {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const prompt = usePrompt()

  const { data, isLoading, error } = useQuery({
    queryKey: ["sales-rep-deletion", rep.id],
    queryFn: () =>
      sdk.client.fetch<RepDeletionCheck>(`/admin/sales-reps/${rep.id}/deletion`),
  })

  const remove = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/sales-reps/${rep.id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success(`${rep.name} deleted`)
      navigate("/sales-reps")
      for (const key of ["sales-reps", "rep-balances", "applications"]) {
        queryClient.invalidateQueries({ queryKey: [key] })
      }
    },
    onError: (failure) => {
      toast.error(errorMessage(failure))
      // What was on record may have changed since the page was opened
      queryClient.invalidateQueries({ queryKey: ["sales-rep-deletion", rep.id] })
    },
  })

  const confirmDelete = async () => {
    const confirmed = await prompt({
      title: `Delete ${rep.name}?`,
      description: `${rep.name}'s portal login ends, the invitations they sent are withdrawn and they disappear from the lists. This can't be undone here.`,
      confirmText: "Delete",
      cancelText: "Cancel",
    })
    if (confirmed) {
      remove.mutate()
    }
  }

  const blockers = data?.blockers ?? []
  const canDelete = data?.can_delete === true
  const hasMoney = blockers.some((blocker) => blocker.code === "money")

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Delete rep</Heading>
        <Button
          size="small"
          variant="danger"
          disabled={!canDelete}
          isLoading={remove.isPending}
          onClick={confirmDelete}
        >
          Delete
        </Button>
      </div>
      <div className="flex flex-col gap-y-2 px-6 py-4">
        {isLoading ? (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Checking what is on record…
          </Text>
        ) : error || !data ? (
          <Text size="small" leading="compact" className="text-ui-fg-error">
            Could not check whether {rep.name} can be deleted.
          </Text>
        ) : canDelete ? (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {rep.name} has no commission, clients or recruits on record, so they
            can be deleted. To keep them but stop new work, deactivate them in
            Edit instead.
          </Text>
        ) : (
          <>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {rep.name} can't be deleted:
            </Text>
            <ul className="list-disc pl-5">
              {blockers.map((blocker) => (
                <li key={blocker.code}>
                  <Text size="small" leading="compact" className="text-ui-fg-subtle">
                    {blocker.message}
                  </Text>
                </li>
              ))}
            </ul>
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              {hasMoney
                ? "Money on record stays: the statements and reports are built from it. Deactivate them in Edit instead."
                : "Settle these first, or deactivate them in Edit instead."}
            </Text>
          </>
        )}
      </div>
    </Container>
  )
}
