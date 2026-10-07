import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Container,
  createDataTableColumnHelper,
  DataTable,
  DataTablePaginationState,
  Heading,
  Tabs,
  Text,
  useDataTable,
} from "@medusajs/ui"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { sdk } from "../../../lib/client"
import { applicationBadge, formatDate } from "../../../lib/format"
import { Application, ApplicationList, ApplicationStatus } from "../../../lib/types"

const PAGE_SIZE = 20

const TABS: { value: ApplicationStatus; label: string }[] = [
  { value: "applied", label: "Waiting" },
  { value: "approved", label: "Approved" },
  { value: "declined", label: "Declined" },
  { value: "invited", label: "Invited" },
]

const EMPTY: Record<ApplicationStatus, string> = {
  applied:
    "Nothing is waiting. When someone a rep invited applies, it shows up here and you get an email.",
  approved: "No application has been approved yet.",
  declined: "No application has been declined.",
  invited: "No invitation is waiting for an answer.",
  canceled: "No invitation was withdrawn.",
}

const columnHelper = createDataTableColumnHelper<Application>()

const columns = [
  columnHelper.display({
    id: "candidate",
    header: "Candidate",
    cell: ({ row }) => (
      <div className="flex flex-col py-1">
        <Text size="small" leading="compact" weight="plus">
          {row.original.name}
        </Text>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          {row.original.email}
        </Text>
      </div>
    ),
  }),
  columnHelper.display({
    id: "recruiter",
    header: "Recruited by",
    cell: ({ row }) => row.original.recruiter?.name ?? "-",
  }),
  columnHelper.display({
    id: "date",
    header: "Date",
    cell: ({ row }) => {
      const { status, applied_at, decided_at, expires_at, invited_at, expired } = row.original

      if (status === "applied") return `Applied ${formatDate(applied_at ?? invited_at)}`
      if (status === "approved" || status === "declined") {
        return `${status === "approved" ? "Approved" : "Declined"} ${formatDate(decided_at ?? invited_at)}`
      }
      return expired
        ? `Link ended ${formatDate(expires_at)}`
        : `Link works until ${formatDate(expires_at)}`
    },
  }),
  columnHelper.display({
    id: "currency",
    header: "Wants paid in",
    cell: ({ row }) => row.original.requested_currency_code?.toUpperCase() ?? "-",
  }),
  columnHelper.display({
    id: "status",
    header: "Status",
    cell: ({ row }) => {
      const badge = applicationBadge(row.original)

      return (
        <Badge size="2xsmall" color={badge.color}>
          {badge.label}
        </Badge>
      )
    },
  }),
]

const ApplicationsPage = () => {
  const navigate = useNavigate()
  const [status, setStatus] = useState<ApplicationStatus>("applied")
  const [pagination, setPagination] = useState<DataTablePaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  })
  const offset = pagination.pageIndex * PAGE_SIZE

  const { data, isLoading } = useQuery({
    queryKey: ["applications", status, offset],
    queryFn: () =>
      sdk.client.fetch<ApplicationList>("/admin/sales-commission/applications", {
        query: { status, limit: PAGE_SIZE, offset },
      }),
    placeholderData: keepPreviousData,
  })

  const table = useDataTable({
    data: data?.applications ?? [],
    columns,
    getRowId: (application) => application.id,
    rowCount: data?.count ?? 0,
    isLoading,
    pagination: { state: pagination, onPaginationChange: setPagination },
    // The review page also shows an application after it was decided
    onRowClick: (_, application) =>
      navigate(`/sales-reps/applications/${application.id}`),
  })
  const counts = useMemo(() => data?.counts, [data])

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-col gap-y-1 px-6 py-4">
        <Heading>Applications</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Reps invite people to join. They apply from a personal link, and
          nothing is created or paid until you approve.
        </Text>
      </div>
      <div className="px-6 py-3">
        <Tabs
          value={status}
          onValueChange={(value) => {
            setStatus(value as ApplicationStatus)
            setPagination({ pageIndex: 0, pageSize: PAGE_SIZE })
          }}
        >
          <Tabs.List>
            {TABS.map((tab) => (
              <Tabs.Trigger key={tab.value} value={tab.value}>
                {tab.label}
                {counts ? ` (${counts[tab.value]})` : ""}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        </Tabs>
      </div>
      {!isLoading && data?.applications.length === 0 ? (
        <div className="px-6 py-6">
          <Text size="small" className="text-ui-fg-subtle">
            {EMPTY[status]}
          </Text>
        </div>
      ) : (
        <DataTable instance={table}>
          <DataTable.Table />
          <DataTable.Pagination />
        </DataTable>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Applications",
})

export default ApplicationsPage
