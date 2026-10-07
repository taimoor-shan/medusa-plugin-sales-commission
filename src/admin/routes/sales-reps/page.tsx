import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Users } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  createDataTableColumnHelper,
  DataTable,
  DataTablePaginationState,
  Heading,
  useDataTable,
} from "@medusajs/ui"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { CreateSalesRepModal } from "../../components/create-sales-rep-modal"
import { sdk } from "../../lib/client"
import { formatMoney } from "../../lib/format"
import { ApplicationList, CurrencyBalance, SalesRep } from "../../lib/types"

const PAGE_SIZE = 20

const columnHelper = createDataTableColumnHelper<SalesRep>()

type Balances = Record<string, CurrencyBalance[]>

const buildColumns = (balances: Balances) => [
  columnHelper.accessor("name", { header: "Name" }),
  columnHelper.accessor("email", { header: "Email" }),
  columnHelper.accessor("payout_currency_code", {
    header: "Paid in",
    cell: ({ getValue }) => (getValue() ? getValue()!.toUpperCase() : "As earned"),
  }),
  columnHelper.display({
    id: "payable",
    header: "Payable now",
    cell: ({ row }) => {
      const payable = (balances[row.original.id] ?? []).filter((b) => b.payable > 0)

      return payable.length
        ? payable.map((b) => formatMoney(b.payable, b.currency_code)).join(", ")
        : "-"
    },
  }),
  columnHelper.accessor("is_active", {
    header: "Status",
    cell: ({ getValue }) => (
      <Badge size="2xsmall" color={getValue() ? "green" : "grey"}>
        {getValue() ? "Active" : "Inactive"}
      </Badge>
    ),
  }),
]

const SalesRepsPage = () => {
  const navigate = useNavigate()
  const [search, setSearch] = useState("")
  const [pagination, setPagination] = useState<DataTablePaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  })
  const offset = pagination.pageIndex * PAGE_SIZE

  const { data: balanceData } = useQuery({
    queryKey: ["rep-balances"],
    queryFn: () =>
      sdk.client.fetch<{ balances: Balances }>("/admin/sales-commission/balances"),
  })
  const columns = useMemo(
    () => buildColumns(balanceData?.balances ?? {}),
    [balanceData]
  )

  // What is waiting for the owner, so it isn't missed
  const { data: applicationData } = useQuery({
    queryKey: ["applications", "waiting"],
    queryFn: () =>
      sdk.client.fetch<ApplicationList>("/admin/sales-commission/applications", {
        query: { status: "applied", limit: 1 },
      }),
  })
  const waiting = applicationData?.counts.applied ?? 0

  const { data, isLoading } = useQuery({
    queryKey: ["sales-reps", offset, search],
    queryFn: () =>
      sdk.client.fetch<{ sales_reps: SalesRep[]; count: number }>(
        "/admin/sales-reps",
        {
          query: {
            limit: PAGE_SIZE,
            offset,
            order: "name",
            q: search || undefined,
          },
        }
      ),
    placeholderData: keepPreviousData,
  })

  const table = useDataTable({
    data: data?.sales_reps ?? [],
    columns,
    getRowId: (rep) => rep.id,
    rowCount: data?.count ?? 0,
    isLoading,
    search: { state: search, onSearchChange: setSearch },
    pagination: { state: pagination, onPaginationChange: setPagination },
    onRowClick: (_, rep) => navigate(`/sales-reps/${rep.id}`),
  })

  return (
    <Container className="divide-y p-0">
      <DataTable instance={table}>
        <DataTable.Toolbar className="flex flex-col items-start justify-between gap-2 px-6 py-4 md:flex-row md:items-center">
          <Heading>Sales Reps</Heading>
          <div className="flex items-center gap-x-2">
            <DataTable.Search placeholder="Search by name or email" />
            <Button size="small" variant="secondary" asChild>
              <Link to="/sales-reps/applications">
                Applications{waiting > 0 ? ` (${waiting})` : ""}
              </Link>
            </Button>
            <Button size="small" variant="secondary" asChild>
              <Link to="/sales-reps/payment-run">Payment run</Link>
            </Button>
            <Button size="small" variant="secondary" asChild>
              <Link to="/sales-reps/report">Monthly report</Link>
            </Button>
            <CreateSalesRepModal />
          </div>
        </DataTable.Toolbar>
        <DataTable.Table />
        <DataTable.Pagination />
      </DataTable>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Sales Reps",
  icon: Users,
})

export default SalesRepsPage
