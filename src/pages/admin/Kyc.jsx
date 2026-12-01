
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useKycQueue, useKycActions } from '../../hooks/useKyc';
import { shortDate, dateTime } from '../../lib/format';
import { friendlyError } from '../../lib/errors';
import { Card } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import { Textarea } from '../../components/ui/Field';
import StatusBadge from '../../components/ui/Status';
import { EmptyState, ErrorState, SkeletonLines } from '../../components/ui/States';
import { useToast } from '../../components/ui/Toast';
import './admin.css';

const TABS = [
  { value: 'PENDING', label: 'Awaiting review' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'REJECTED', label: 'Rejected' },
];

export default function Kyc() {
  const [tab, setTab] = useState('PENDING');
  const queue = useKycQueue(tab);
  const { reviewKyc } = useKycActions();
  const { toast, toastError } = useToast();
  const [rejecting, setRejecting] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const approve = async (row) => {
    setBusyId(row.user_id);

    try {
      await reviewKyc(row.user_id, true);
      toast(`${row.full_name} verified. They can withdraw now.`);
      queue.refetch();
    } catch (err) {
      toastError(friendlyError(err));
    } finally {
      setBusyId(null);
    }
  };

  const rows = queue.data || [];

  return (
    <>
      <header className="page-head">
        <h1>Verification</h1>
        <p>Review each customer's submitted personal details before approving verification.</p>
      </header>

      <div className="seg" role="tablist" aria-label="Verification status">
        {TABS.map((t) => (
          <button
            key={t.value}
            role="tab"
            aria-selected={tab === t.value}
            className={`seg-btn${tab === t.value ? ' is-on' : ''}`}
            onClick={() => setTab(t.value)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {queue.loading && <SkeletonLines count={3} height={150} />}

      {queue.error && !queue.loading && (
        <ErrorState
          message={queue.error}
          onRetry={queue.refetch}
        />
      )}

      {!queue.loading && !queue.error && !rows.length && (
        <Card large>
          <EmptyState
            title={tab === 'PENDING' ? 'Nothing waiting' : 'Nothing here'}
            message={
              tab === 'PENDING'
                ? 'Customer verification submissions will appear here.'
                : 'No records with that status yet.'
            }
            Icon={ShieldCheck}
          />
        </Card>
      )}

      <div className="stack">
        {rows.map((row) => (
          <Card key={row.id}>
            <div
              className="row-between"
              style={{ alignItems: 'flex-start' }}
            >
              <div style={{ minWidth: 0 }}>
                <Link
                  to={`/admin/users/${row.user_id}`}
                  className="ledger-name"
                >
                  {row.customer?.full_name || row.full_name}
                </Link>

                <p
                  className="xs muted num"
                  style={{ margin: '2px 0 0' }}
                >
                  {row.customer?.member_id || 'Customer'} · submitted{' '}
                  {shortDate(row.submitted_at)}
                </p>
              </div>

              <StatusBadge status={row.status} />
            </div>

            <dl
              className="detail-list"
              style={{ marginTop: 'var(--s-3)' }}
            >
              <div>
                <dt>Full name</dt>
                <dd>{row.full_name}</dd>
              </div>

              <div>
                <dt>Date of birth</dt>
                <dd>{shortDate(row.date_of_birth)}</dd>
              </div>

              <div>
                <dt>Phone</dt>
                <dd className="num">{row.phone}</dd>
              </div>

              <div>
                <dt>Address</dt>
                <dd>
                  {[row.address_line, row.city, row.state]
                    .filter(Boolean)
                    .join(', ') || 'Not provided'}
                </dd>
              </div>

              <div>
                <dt>Submitted</dt>
                <dd>{dateTime(row.submitted_at)}</dd>
              </div>

              {row.reviewed_at && (
                <div>
                  <dt>Reviewed</dt>
                  <dd>{dateTime(row.reviewed_at)}</dd>
                </div>
              )}
            </dl>

            {row.rejection_reason && (
              <p
                className="xs"
                style={{
                  color: 'var(--danger)',
                  marginTop: 6,
                }}
              >
                Rejection reason: {row.rejection_reason}
              </p>
            )}

            <div className="kyc-actions">
              {row.status !== 'VERIFIED' && (
                <Button
                  size="sm"
                  loading={busyId === row.user_id}
                  onClick={() => approve(row)}
                >
                  Approve
                </Button>
              )}

              {row.status === 'PENDING' && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setRejecting(row)}
                >
                  Reject
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      <RejectModal
        row={rejecting}
        onClose={() => setRejecting(null)}
        onDone={queue.refetch}
      />
    </>
  );
}

function RejectModal({ row, onClose, onDone }) {
  const { reviewKyc } = useKycActions();
  const { toast, toastError } = useToast();

  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  if (!row) return null;

  const submit = async () => {
    if (!reason.trim()) {
      return setError(
        'The customer sees this, so tell them what to fix.'
      );
    }

    setBusy(true);
    setError(null);

    try {
      await reviewKyc(row.user_id, false, reason);

      toast('Rejected. They can correct their details and resubmit.');

      setReason('');
      onClose();
      onDone();
    } catch (err) {
      toastError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Reject this submission"
      description={row.customer?.full_name || row.full_name}
      footer={
        <>
          <Button
            variant="outline"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </Button>

          <Button
            variant="danger"
            onClick={submit}
            loading={busy}
          >
            Reject
          </Button>
        </>
      }
    >
      <p className="muted small">
        The customer can correct the problem and submit again.
        Explain clearly what needs to be corrected.
      </p>

      <Textarea
        label="Reason"
        value={reason}
        onChange={(value) => setReason(value)}
        error={error}
        placeholder="Please check that your name and date of birth are correct."
      />
    </Modal>
  );
}
