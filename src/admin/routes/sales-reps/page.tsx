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
import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { CreateSalesRepModal } from "../../components/create-sales-rep-modal"
import { sdk } from "../../lib/client"
import { SalesRep } from "../../lib/types"

const PAGE_SIZE = 20

const columnHelper = createDataTableColumnHelper<SalesRep>()

const columns = [
  columnHelper.accessor("name", { header: "Name" }),
  columnHelper.accessor("email", { header: "Email" }),
  columnHelper.accessor("phone", {
    header: "Phone",
    cell: ({ getValue }) => getValue() || "-",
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
