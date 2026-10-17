import { ArrowUpTray } from "@medusajs/icons"
import {
  Alert,
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Label,
  Select,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ReactNode, useEffect, useRef, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { ClientRateField } from "../../../../components/client-rate-field"
import { DeclineApplicationDrawer } from "../../../../components/decline-application-drawer"
import { Loading } from "../../../../components/loading"
import { sdk } from "../../../../lib/client"
import { clientRateError, parseClientRate } from "../../../../lib/client-rate"
import { readAsBase64 } from "../../../../lib/download"
import {
  applicationBadge,
  errorMessage,
  formatDate,
  formatSize,
  level2Duration,
} from "../../../../lib/format"
import { ApplicationDetail } from "../../../../lib/types"

const CONTRACT_TYPES = ["application/pdf", "image/jpeg", "image/png"]
const MAX_CONTRACT_BYTES = 10 * 1024 * 1024
const DURATIONS = [12, 24, 36]

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="grid grid-cols-[10rem_1fr] items-baseline gap-x-4 py-1.5">
    <Text size="small" leading="compact" className="text-ui-fg-subtle">
      {label}
    </Text>
    <Text size="small" leading="compact">
      {children || "-"}
    </Text>
  </div>
)

const ApplicationPage = () => {
  const { id = "" } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const fileInput = useRef<HTMLInputElement>(null)

  const [rate, setRate] = useState("")
  const [months, setMonths] = useState("none")
  const [currency, setCurrency] = useState("as_earned")
  const [clientRate, setClientRate] = useState("")
  const [contract, setContract] = useState<File | null>(null)
  const [declining, setDeclining] = useState(false)

  const { data, isLoading, error } = useQuery({
    queryKey: ["application", id],
    queryFn: () =>
      sdk.client.fetch<ApplicationDetail>(`/admin/sales-commission/applications/${id}`),
    enabled: !!id,
  })

  // The form starts from the owner's defaults, and from the currency asked for
  const loaded = data?.application.id
  useEffect(() => {
    if (!data) return
    setRate(String(data.defaults.level2_rate))
    setMonths(data.defaults.level2_months ? String(data.defaults.level2_months) : "none")
    const asked = data.application.requested_currency_code
    setCurrency(asked === "eur" || asked === "huf" ? asked : "as_earned")
  }, [loaded]) // eslint-disable-line react-hooks/exhaustive-deps

  const approve = useMutation({
    mutationFn: async () =>
      sdk.client.fetch<{ sales_rep: { id: string } }>(
        `/admin/sales-commission/applications/${id}/approve`,
        {
          method: "POST",
          body: {
            level2_rate: Number(rate),
            level2_months: months === "none" ? null : Number(months),
            payout_currency_code: currency === "as_earned" ? null : currency,
            client_rate: parseClientRate(clientRate),
            contract: contract
              ? {
                  file_name: contract.name,
                  mime_type: contract.type,
                  content_base64: await readAsBase64(contract),
                }
              : null,
          },
        }
      ),
    onSuccess: ({ sales_rep }) => {
      for (const key of ["applications", "application", "sales-reps", "rep-balances"]) {
        queryClient.invalidateQueries({ queryKey: [key] })
      }
      toast.success("Rep created. A welcome email with a link to set a password is on its way")
      navigate(`/sales-reps/${sales_rep.id}`)
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  const onFile = (file?: File) => {
    if (!file) return
    if (!CONTRACT_TYPES.includes(file.type)) {
      return toast.error("Upload a PDF, JPEG or PNG file")
    }
    if (file.size > MAX_CONTRACT_BYTES) {
      return toast.error("Contracts can be at most 10 MB")
    }
    setContract(file)
  }

  if (isLoading) {
    return (
      <Container className="p-0">
        <Loading />
      </Container>
    )
  }
  if (error || !data) {
    return (
      <Container>
        <Text size="small" className="text-ui-fg-subtle">
          {error ? errorMessage(error) : "Application not found"}
        </Text>
      </Container>
    )
  }

  const { application, recruiter, defaults, blockers } = data
  // Only an application decided long ago can have lost its recruiter
  const recruiterName = recruiter?.name ?? "The recruiter"
  const badge = applicationBadge(application)
  const waiting = application.status === "applied"
  const rateValid = rate !== "" && Number(rate) >= 0 && Number(rate) <= 100
  const durations = [...new Set([...DURATIONS, ...(defaults.level2_months ? [defaults.level2_months] : [])])].sort(
    (a, b) => a - b
  )

  return (
    <div className="flex flex-col gap-y-3">
      <Container className="divide-y p-0">
        <div className="flex flex-col items-start justify-between gap-2 px-6 py-4 md:flex-row md:items-center">
          <div className="flex flex-col gap-y-1">
            <div className="flex items-center gap-x-2">
              <Heading>{application.name}</Heading>
              <Badge size="2xsmall" color={badge.color}>
                {badge.label}
              </Badge>
            </div>
            <Text size="small" className="text-ui-fg-subtle">
              <Link
                to="/sales-reps/applications"
                className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
              >
                Applications
              </Link>
            </Text>
          </div>
        </div>

        <div className="px-6 py-4">
          <Text size="small" leading="compact" weight="plus" className="mb-2">
            Application
          </Text>
          <Field label="Email">{application.email}</Field>
          <Field label="Phone">{application.phone}</Field>
          <Field label="Company or tax number">{application.company}</Field>
          <Field label="Applied">
            {application.applied_at ? formatDate(application.applied_at) : "Has not applied yet"}
          </Field>
          <Field label="Recruited by">
            {application.recruiter ? (
              <Link
                to={`/sales-reps/${application.recruiter.id}`}
                className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
              >
                {application.recruiter.name}
              </Link>
            ) : null}
          </Field>
          {application.note && <Field label="Note from the recruiter">{application.note}</Field>}
          {application.status === "invited" && (
            <Field label="Link">
              {application.expired
                ? `Ended ${formatDate(application.expires_at)}`
                : `Works until ${formatDate(application.expires_at)}`}
            </Field>
          )}
        </div>
      </Container>

      {waiting && (
        <Container className="divide-y p-0">
          <div className="px-6 py-4">
            <Heading level="h2">Terms</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Level 2 is what {recruiterName} earns on {application.name}'s
              clients' net sales, on top of {application.name}'s own commission.
            </Text>
          </div>

          {blockers.length > 0 && (
            <div className="flex flex-col gap-y-2 px-6 py-4">
              {blockers.map((blocker) => (
                <Alert key={blocker} variant="error">
                  {blocker}
                </Alert>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 px-6 py-4 md:grid-cols-2">
            <div className="flex flex-col gap-y-2">
              <Label htmlFor="level2-rate">Level 2 for {recruiterName} (%)</Label>
              <Input
                id="level2-rate"
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
              />
              {String(defaults.level2_rate) === rate && (
                <Text size="xsmall" leading="compact" className="text-ui-fg-muted">
                  Default from the settings
                </Text>
              )}
            </div>
            <div className="flex flex-col gap-y-2">
              <Label>Level 2 lasts</Label>
              <Select value={months} onValueChange={setMonths}>
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  <Select.Item value="none">{level2Duration(null)}</Select.Item>
                  {durations.map((n) => (
                    <Select.Item key={n} value={String(n)}>
                      {level2Duration(n)}
                    </Select.Item>
                  ))}
                </Select.Content>
              </Select>
            </div>
            <div className="flex flex-col gap-y-2">
              <Label>
                Paid in
                {application.requested_currency_code
                  ? ` (requested: ${application.requested_currency_code.toUpperCase()})`
                  : ""}
              </Label>
              <Select value={currency} onValueChange={setCurrency}>
                <Select.Trigger>
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  <Select.Item value="as_earned">As earned, in the order's currency</Select.Item>
                  <Select.Item value="eur">EUR</Select.Item>
                  <Select.Item value="huf">HUF</Select.Item>
                </Select.Content>
              </Select>
            </div>
            <ClientRateField
              id="client-rate"
              value={clientRate}
              onChange={setClientRate}
            />
            <div className="flex flex-col gap-y-2">
              <Label>Contract (optional)</Label>
              <div className="flex items-center gap-x-2">
                <Button
                  size="small"
                  variant="secondary"
                  type="button"
                  onClick={() => fileInput.current?.click()}
                >
                  <ArrowUpTray />
                  {contract ? "Change file" : "Upload the signed PDF"}
                </Button>
                {contract && (
                  <Text size="small" leading="compact" className="truncate">
                    {contract.name} · {formatSize(contract.size)}
                  </Text>
                )}
                <input
                  ref={fileInput}
                  type="file"
                  accept={CONTRACT_TYPES.join(",")}
                  className="hidden"
                  onChange={(e) => {
                    onFile(e.target.files?.[0])
                    e.target.value = ""
                  }}
                />
              </div>
              <Text size="xsmall" leading="compact" className="text-ui-fg-muted">
                You can also add it later on the rep's page.
              </Text>
            </div>
          </div>

          <div className="flex flex-col items-start justify-between gap-3 px-6 py-4 md:flex-row md:items-center">
            <Text size="small" className="text-ui-fg-subtle md:max-w-md">
              Approving creates the rep, links {recruiterName} as their
              recruiter from today, and emails them a link to set a password and
              sign in to the sales portal.
            </Text>
            <div className="flex items-center gap-x-2">
              <Button
                size="small"
                variant="secondary"
                disabled={approve.isPending}
                onClick={() => setDeclining(true)}
              >
                Decline…
              </Button>
              <Button
                size="small"
                disabled={
                  !rateValid ||
                  !!clientRateError(clientRate) ||
                  blockers.length > 0
                }
                isLoading={approve.isPending}
                onClick={() => approve.mutate()}
              >
                Approve and create rep
              </Button>
            </div>
          </div>
        </Container>
      )}

      {application.status === "approved" && (
        <Container className="flex flex-col gap-y-2 px-6 py-4">
          <Text size="small" leading="compact" weight="plus">
            Approved {application.decided_at ? formatDate(application.decided_at) : ""}
          </Text>
          {application.sales_rep_id && (
            <Text size="small" leading="compact">
              <Link
                to={`/sales-reps/${application.sales_rep_id}`}
                className="text-ui-fg-interactive hover:text-ui-fg-interactive-hover"
              >
                Open the rep
              </Link>
            </Text>
          )}
        </Container>
      )}

      {application.status === "declined" && (
        <Container className="flex flex-col gap-y-2 px-6 py-4">
          <Text size="small" leading="compact" weight="plus">
            Declined {application.decided_at ? formatDate(application.decided_at) : ""}
          </Text>
          {application.decision_reason && (
            <Text size="small" leading="compact" className="text-ui-fg-subtle">
              Your reason: {application.decision_reason}
            </Text>
          )}
        </Container>
      )}

      {(application.status === "invited" || application.status === "canceled") && (
        <Container className="px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            {application.status === "canceled"
              ? "The rep withdrew this invitation."
              : "This person has not applied yet. You will get an email when they do."}
          </Text>
        </Container>
      )}

      <DeclineApplicationDrawer
        applicationId={application.id}
        name={application.name}
        open={declining}
        onOpenChange={setDeclining}
      />
    </div>
  )
}

export default ApplicationPage
