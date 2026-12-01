import { Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useParams } from "react-router-dom"
import { BalanceSection } from "../../../components/balance-section"
import { CardSection } from "../../../components/card-section"
import { ClientLinkSection } from "../../../components/client-link-section"
import { ClientsSection } from "../../../components/clients-section"
import { ContractsSection } from "../../../components/contracts-section"
import { DeleteSection } from "../../../components/delete-section"
import { PortalSection } from "../../../components/portal-section"
import { ProfileSection } from "../../../components/profile-section"
import { ReferralSection } from "../../../components/referral-section"
import { StatementSection } from "../../../components/statement-section"
import { sdk } from "../../../lib/client"
import { SalesRepDetail } from "../../../lib/types"
import { Loading } from "../../../components/loading"

const SalesRepDetailPage = () => {
  const { id } = useParams()

  const { data, isLoading, error } = useQuery({
    queryKey: ["sales-rep", id],
    queryFn: () => sdk.client.fetch<SalesRepDetail>(`/admin/sales-reps/${id}`),
    enabled: !!id,
  })

  if (isLoading) {
    return <Loading />
  }
  if (error || !data) {
    return (
      <Text size="small" className="text-ui-fg-error">
        This sales rep could not be loaded.
      </Text>
    )
  }

  return (
    <div className="flex flex-col gap-y-3 xl:flex-row xl:items-start xl:gap-x-4">
      <div className="flex w-full flex-col gap-y-3">
        <ProfileSection key={data.sales_rep.id} rep={data.sales_rep} />
        <BalanceSection repId={data.sales_rep.id} />
        <StatementSection
          repId={data.sales_rep.id}
          payoutCurrency={data.sales_rep.payout_currency_code}
        />
      </div>
      <div className="flex w-full flex-col gap-y-3 xl:max-w-[400px]">
        <ReferralSection
          repId={data.sales_rep.id}
          referral={data.referral}
          referredReps={data.referred_reps}
        />
        <PortalSection rep={data.sales_rep} portal={data.portal} />
        <ClientLinkSection rep={data.sales_rep} />
        <CardSection rep={data.sales_rep} />
        <ClientsSection repId={data.sales_rep.id} />
        <ContractsSection repId={data.sales_rep.id} />
        <DeleteSection rep={data.sales_rep} />
      </div>
    </div>
  )
}

export default SalesRepDetailPage
