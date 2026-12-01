
import { useState } from 'react';
import { ShieldCheck, ShieldAlert, Clock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMyKyc, useKycActions } from '../../hooks/useKyc';
import { shortDate } from '../../lib/format';
import { friendlyError } from '../../lib/errors';
import { isPhone } from '../../lib/validate';
import { Card, CardHead } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import { Input } from '../../components/ui/Field';
import { ErrorState, SkeletonLines } from '../../components/ui/States';
import { useToast } from '../../components/ui/Toast';
import './verification.css';

export default function Verification() {
  const { profile, refreshProfile } = useAuth();
  const kyc = useMyKyc();
  const status = kyc.data?.status;

  if (kyc.loading) {
    return (
      <>
        <header className="page-head"><h1>Verification</h1></header>
        <SkeletonLines count={3} height={80} />
      </>
    );
  }

  if (kyc.error) {
    return (
      <>
        <header className="page-head"><h1>Verification</h1></header>
        <ErrorState message={kyc.error} onRetry={kyc.refetch} />
      </>
    );
  }

  if (status === 'VERIFIED') return <VerifiedView record={kyc.data} />;
  if (status === 'PENDING') return <PendingView record={kyc.data} />;

  return (
    <SubmitView
      profile={profile}
      record={kyc.data}
      onDone={() => {
        kyc.refetch();
        refreshProfile();
      }}
    />
  );
}

/* VERIFIED */

function VerifiedView({ record }) {
  return (
    <>
      <header className="page-head">
        <h1>Verification</h1>
      </header>

      <div className="kyc-banner is-ok">
        <ShieldCheck size={26} />
        <div>
          <strong>Your identity is verified</strong>
          <p>You can request withdrawals. Verified {shortDate(record.reviewed_at)}.</p>
        </div>
      </div>

      <Card large style={{ marginTop: 'var(--s-4)' }}>
        <CardHead title="Your verification details" />
        <dl className="detail-list">
          <div><dt>Full name</dt><dd>{record.full_name}</dd></div>
          <div><dt>Phone</dt><dd>{record.phone}</dd></div>
          <div><dt>Date of birth</dt><dd>{shortDate(record.date_of_birth)}</dd></div>
          <div>
            <dt>Address</dt>
            <dd>{[record.address_line, record.city, record.state].filter(Boolean).join(', ')}</dd>
          </div>
        </dl>

        <p className="field-hint">
          Your verification details are only accessible to BudgetSave administrators.
        </p>
      </Card>
    </>
  );
}

/* PENDING */

function PendingView({ record }) {
  return (
    <>
      <header className="page-head">
        <h1>Verification</h1>
      </header>

      <div className="kyc-banner is-pending">
        <Clock size={26} />
        <div>
          <strong>Under review</strong>
          <p>Submitted {shortDate(record.submitted_at)}. This usually takes a working day.</p>
        </div>
      </div>

      <Card large style={{ marginTop: 'var(--s-4)' }}>
        <CardHead title="What you submitted" />
        <dl className="detail-list">
          <div><dt>Full name</dt><dd>{record.full_name}</dd></div>
          <div><dt>Phone</dt><dd>{record.phone}</dd></div>
          <div><dt>Date of birth</dt><dd>{shortDate(record.date_of_birth)}</dd></div>
          <div>
            <dt>Address</dt>
            <dd>{[record.address_line, record.city, record.state].filter(Boolean).join(', ')}</dd>
          </div>
        </dl>

        <p className="field-hint">
          You can keep contributing while your verification is reviewed.
          Withdrawals become available after approval.
        </p>
      </Card>
    </>
  );
}

/* SUBMISSION */

function SubmitView({ profile, record, onDone }) {
  const { submitKyc } = useKycActions();
  const { toast, toastError } = useToast();

  const [form, setForm] = useState({
    fullName: record?.full_name || profile?.full_name || '',
    phone: record?.phone || profile?.phone || '',
    dateOfBirth: record?.date_of_birth || '',
    address: record?.address_line || '',
    city: record?.city || '',
    state: record?.state || '',
  });

  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) =>
    setForm((current) => ({
      ...current,
      [key]: e.target.value,
    }));

  const eighteenYearsAgo = () => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 18);
    return d.toISOString().slice(0, 10);
  };

  const validate = () => {
    const next = {};

    if (!form.fullName.trim()) {
      next.fullName = 'Enter your full name.';
    }

    if (!isPhone(form.phone)) {
      next.phone = 'Enter a valid Nigerian phone number.';
    }

    if (!form.dateOfBirth) {
      next.dateOfBirth = 'Enter your date of birth.';
    } else if (form.dateOfBirth > eighteenYearsAgo()) {
      next.dateOfBirth = 'You must be at least 18.';
    }

    if (!form.address.trim()) {
      next.address = 'Enter your residential address.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();

    if (!validate()) return;

    setBusy(true);

    try {
      await submitKyc(profile.id, form);
      toast('Details submitted. You will hear back within a working day.');
      onDone();
    } catch (err) {
      toastError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <header className="page-head">
        <h1>Verify your identity</h1>
        <p>Required before your first withdrawal.</p>
      </header>

      {record?.status === 'REJECTED' && (
        <div className="kyc-banner is-rejected">
          <ShieldAlert size={26} />
          <div>
            <strong>Not approved</strong>
            <p>{record.rejection_reason}</p>
          </div>
        </div>
      )}

      <div className="kyc-why">
        <p>
          BudgetSave protects your savings. Please provide your personal
          details so our administrators can review your withdrawal verification.
        </p>

        <p className="small">
          <strong>Your collector cannot see these details.</strong>
          Only BudgetSave administrators can review them.
        </p>
      </div>

      <Card large style={{ marginTop: 'var(--s-4)' }}>
        <form onSubmit={submit} noValidate>
          <Input
            label="Full name"
            value={form.fullName}
            onChange={set('fullName')}
            error={errors.fullName}
            autoComplete="name"
          />

          <Input
            label="Phone number"
            type="tel"
            inputMode="tel"
            value={form.phone}
            onChange={set('phone')}
            error={errors.phone}
            autoComplete="tel"
          />

          <Input
            label="Date of birth"
            type="date"
            value={form.dateOfBirth}
            max={eighteenYearsAgo()}
            onChange={set('dateOfBirth')}
            error={errors.dateOfBirth}
          />

          <Input
            label="Residential address"
            value={form.address}
            onChange={set('address')}
            error={errors.address}
            placeholder="House number and street"
            autoComplete="street-address"
          />

          <div className="grid-2">
            <Input
              label="City / town"
              value={form.city}
              onChange={set('city')}
            />

            <Input
              label="State"
              value={form.state}
              onChange={set('state')}
              placeholder="Oyo"
            />
          </div>

          <Button
            type="submit"
            block
            loading={busy}
            style={{ marginTop: 'var(--s-5)' }}
          >
            Submit for review
          </Button>
        </form>
      </Card>
    </>
  );
}
