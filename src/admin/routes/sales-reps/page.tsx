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
  Label,
  Switch,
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

// A per-viewer convenience only: the list is right without it
const HIDE_INACTIVE_KEY = "sales-reps-hide-inactive"

const readHideInactive = () => {
  try {
    return localStorage.getItem(HIDE_INACTIVE_KEY) === "1"
  } catch {
    return false
  }
}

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
  const [hideInactive, setHideInactive] = useState(readHideInactive)
  const [pagination, setPagination] = useState<DataTablePaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  })
  const offset = pagination.pageIndex * PAGE_SIZE

  const changeHideInactive = (hide: boolean) => {
    setHideInactive(hide)
    setPagination((current) => ({ ...current, pageIndex: 0 }))
    try {
      localStorage.setItem(HIDE_INACTIVE_KEY, hide ? "1" : "0")
    } catch {
      // Not remembered: it still applies now
    }
  }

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
    queryKey: ["sales-reps", offset, search, hideInactive],
    queryFn: () =>
      sdk.client.fetch<{ sales_reps: SalesRep[]; count: number }>(
        "/admin/sales-reps",
        {
          query: {
            limit: PAGE_SIZE,
            offset,
            order: "name",
            q: search || undefined,
            is_active: hideInactive ? "true" : undefined,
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
        {/* In a column below xl: with the sidebar open there isn't room for the heading and every action in one row */}
        <DataTable.Toolbar className="flex flex-col items-start justify-between gap-2 px-6 py-4 xl:flex-row xl:items-center">
          <Heading>Sales Reps</Heading>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-x-2 pr-2">
              <Switch
                id="hide-inactive"
                checked={hideInactive}
                onCheckedChange={changeHideInactive}
              />
              <Label
                htmlFor="hide-inactive"
                size="small"
                weight="plus"
                className="whitespace-nowrap"
              >
                Hide inactive
              </Label>
            </div>
            <DataTable.Search placeholder="Search by name or email" />
            <Button
              size="small"
              variant="secondary"
              className="whitespace-nowrap"
              asChild
            >
              <Link to="/sales-reps/applications">
                Applications{waiting > 0 ? ` (${waiting})` : ""}
              </Link>
            </Button>
            <Button
              size="small"
              variant="secondary"
              className="whitespace-nowrap"
              asChild
            >
              <Link to="/sales-reps/payment-run">Payment run</Link>
            </Button>
            <Button
              size="small"
              variant="secondary"
              className="whitespace-nowrap"
              asChild
            >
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
