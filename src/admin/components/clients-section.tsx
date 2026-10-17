import { TriangleRightMini } from "@medusajs/icons"
import { Container, Heading, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { sdk } from "../lib/client"
import { clientName, formatDate } from "../lib/format"
import { Assignment } from "../lib/types"
import { Loading } from "./loading"

export const ClientsSection = ({ repId }: { repId: string }) => {
  const { data, isLoading } = useQuery({
    queryKey: ["sales-rep-clients", repId],
    queryFn: () =>
      sdk.client.fetch<{ clients: Assignment[] }>(
        `/admin/sales-reps/${repId}/clients`
      ),
  })

  const current = data?.clients.filter((a) => a.ends_at === null) ?? []
  const pastCount = (data?.clients.length ?? 0) - current.length

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Clients</Heading>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          Assign clients from the customer page
        </Text>
      </div>
      <div className="flex flex-col gap-y-2 px-6 py-4">
        {isLoading ? (
          <Loading />
        ) : current.length === 0 ? (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            No clients assigned.
          </Text>
        ) : (
          current.map((assignment) => (
            <Link
              key={assignment.id}
              to={`/customers/${assignment.customer_id}`}
              className="outline-none focus-within:shadow-borders-interactive-with-focus rounded-md [&:hover>div]:bg-ui-bg-component-hover"
            >
              <div className="shadow-elevation-card-rest bg-ui-bg-component rounded-md px-4 py-2 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="flex flex-1 flex-col">
                    <Text size="small" leading="compact" weight="plus">
                      {clientName(assignment.customer)}
                    </Text>
                    <Text size="small" leading="compact" className="text-ui-fg-subtle">
                      {assignment.commission_rate}% since{" "}
                      {formatDate(assignment.starts_at)}
                      {assignment.source === "link" ? " · came through their link" : ""}
                    </Text>
                  </div>
                  <TriangleRightMini className="text-ui-fg-muted rtl:rotate-180" />
                </div>
              </div>
            </Link>
          ))
        )}
        {pastCount > 0 && (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            {pastCount} earlier assignment{pastCount === 1 ? "" : "s"} on record
          </Text>
        )}
      </div>
    </Container>
  )
}
