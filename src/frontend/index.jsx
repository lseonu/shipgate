import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Badge,
  Box,
  Button,
  ButtonGroup,
  DynamicTable,
  EmptyState,
  ErrorMessage,
  Heading,
  HelperMessage,
  Inline,
  Label,
  LineChart,
  Link,
  Lozenge,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTransition,
  ProgressBar,
  RequiredAsterisk,
  SectionMessage,
  SectionMessageAction,
  Select,
  Spinner,
  Stack,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  TextArea,
  Textfield,
  User,
  xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const CHECK_ORDER = [
  'unfinished-work',
  'high-priority-open',
  'blocked-by-open',
  'flagged',
  'missing-acceptance-criteria',
  'unassigned',
  'forbidden-labels',
  'release-date',
];

const SAMPLE_VERSION = 'ShipGate Sample 1.0';
const LOZENGE = { pass: 'success', warn: 'moved', fail: 'removed', waived: 'inprogress', skipped: 'default' };
const BANNER = { GO: 'success', 'GO WITH WARNINGS': 'warning', 'NO-GO': 'error', 'NO DATA': 'information' };
const SEVERITY_OPTIONS = [
  { label: 'Block (NO-GO)', value: 'block' },
  { label: 'Warn', value: 'warn' },
  { label: 'Off', value: 'off' },
];

const cardStyle = xcss({
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius',
  padding: 'space.200',
});

const fmtTime = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

function CheckCard({ check, onWaive, onRevoke, busy }) {
  const showOffenders = check.offenders.length > 0 && check.status !== 'skipped' && check.status !== 'pass';
  return (
    <Box xcss={cardStyle}>
      <Stack space="space.100">
        <Inline space="space.100" alignBlock="center" spread="space-between">
          <Inline space="space.100" alignBlock="center">
            <Lozenge appearance={LOZENGE[check.status]} isBold>
              {check.status === 'waived' ? `waived (${check.originalStatus})` : check.status}
            </Lozenge>
            <Text weight="bold">{check.title}</Text>
          </Inline>
          {(check.status === 'fail' || check.status === 'warn') && (
            <Button appearance="subtle" onClick={() => onWaive(check)} isDisabled={busy}>
              Waive
            </Button>
          )}
          {check.status === 'waived' && (
            <Button appearance="subtle" onClick={() => onRevoke(check)} isDisabled={busy}>
              Revoke waiver
            </Button>
          )}
        </Inline>
        <Text>{check.detail}</Text>
        {check.status === 'waived' && (
          <Inline space="space.050" alignBlock="center">
            <Text>Waived by</Text>
            <User accountId={check.waiver.accountId} />
            <Text>
              on {fmtTime(check.waiver.timestamp)}: “{check.waiver.reason}”
            </Text>
          </Inline>
        )}
        {showOffenders && (
          <DynamicTable
            head={{
              cells: [
                { key: 'key', content: 'Issue' },
                { key: 'summary', content: 'Summary' },
                { key: 'reason', content: 'Why' },
              ],
            }}
            rows={check.offenders.slice(0, 25).map((o) => ({
              key: `${check.id}-${o.key}`,
              cells: [
                { key: 'key', content: check.id === 'release-date' ? <Text>{o.key}</Text> : <Link href={`/browse/${o.key}`}>{o.key}</Link> },
                { key: 'summary', content: o.summary || '—' },
                { key: 'reason', content: o.reason },
              ],
            }))}
          />
        )}
        {showOffenders && check.offenders.length > 25 && <Text>…and {check.offenders.length - 25} more.</Text>}
      </Stack>
    </Box>
  );
}

const NEXT_STEP = {
  'NO-GO': 'Fix or waive every blocking check before you ship.',
  'GO WITH WARNINGS': 'Nothing blocks the release. Review the warnings before you ship.',
  GO: 'Every check passes. This release is clear to ship.',
  'NO DATA': 'This fix version has no issues yet, so there is nothing to evaluate.',
};
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function VerdictBanner({ result }) {
  const count = (st) => result.checks.filter((c) => c.status === st).length;
  const title = result.verdict === 'NO DATA' ? 'NO DATA' : `${result.verdict} · ${result.readiness}% ready`;
  const parts = [
    count('fail') && plural(count('fail'), 'blocking check'),
    count('warn') && plural(count('warn'), 'warning'),
    count('waived') && `${count('waived')} waived`,
    count('pass') && `${count('pass')} passing`,
  ].filter(Boolean);
  return (
    <SectionMessage appearance={BANNER[result.verdict]} title={title}>
      <Stack space="space.100">
        <Text>{NEXT_STEP[result.verdict]}</Text>
        {result.verdict !== 'NO DATA' && (
          <ProgressBar value={result.readiness / 100} appearance={result.verdict === 'GO' ? 'success' : 'default'} ariaLabel={`${result.readiness}% ready`} />
        )}
        {parts.length > 0 && <Text color="color.text.subtle">{parts.join(' · ')}</Text>}
      </Stack>
    </SectionMessage>
  );
}

function PassingTable({ checks }) {
  return (
    <DynamicTable
      head={{ cells: [{ key: 'status', content: 'Status' }, { key: 'check', content: 'Check' }, { key: 'detail', content: 'Result' }] }}
      rows={checks.map((c) => ({
        key: `row-${c.id}`,
        cells: [
          { key: 'status', content: <Lozenge appearance={LOZENGE[c.status]}>{c.status}</Lozenge> },
          { key: 'check', content: c.title },
          { key: 'detail', content: c.detail },
        ],
      }))}
    />
  );
}

function Section({ title, count, appearance, children }) {
  if (!count) return null;
  return (
    <Stack space="space.150">
      <Inline space="space.100" alignBlock="center">
        <Heading size="small">{title}</Heading>
        <Badge appearance={appearance}>{count}</Badge>
      </Inline>
      {children}
    </Stack>
  );
}

function History({ history }) {
  if (!history || history.length < 2) {
    return <Text color="color.text.subtlest">The readiness trend appears after two or more evaluations.</Text>;
  }
  const data = history.map((h) => ({ time: fmtTime(h.timestamp), readiness: h.readiness, series: 'Readiness %' }));
  return <LineChart data={data} xAccessor="time" yAccessor="readiness" colorAccessor="series" title="Readiness over time" height={260} />;
}

function AuditLog({ audit, checkTitles }) {
  if (!audit?.length) return <Text color="color.text.subtlest">No waivers recorded for this release yet.</Text>;
  return (
    <DynamicTable
      head={{
        cells: [
          { key: 'event', content: 'Event' },
          { key: 'check', content: 'Check' },
          { key: 'who', content: 'Who' },
          { key: 'when', content: 'When' },
          { key: 'reason', content: 'Reason' },
        ],
      }}
      rows={[...audit].reverse().map((a, i) => ({
        key: `audit-${i}`,
        cells: [
          { key: 'event', content: <Lozenge appearance={a.event === 'revoked' ? 'removed' : 'inprogress'}>{a.event ?? 'replaced'}</Lozenge> },
          { key: 'check', content: checkTitles?.[a.checkId] ?? a.checkId },
          { key: 'who', content: <User accountId={a.event === 'revoked' ? a.revokedBy : a.accountId} /> },
          { key: 'when', content: fmtTime(a.revokedAt ?? a.replacedAt ?? a.timestamp) },
          { key: 'reason', content: a.reason },
        ],
      }))}
    />
  );
}

function SettingsTab({ checkTitles, onSaved }) {
  const [policy, setPolicy] = useState(null);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    invoke('getPolicy').then((r) => (r.ok ? setPolicy(r.policy) : setError(r.error)));
  }, []);

  if (error) return <SectionMessage appearance="error" title="Could not load the policy"><Text>{error}</Text></SectionMessage>;
  if (!policy) return <Spinner label="Loading policy" />;

  const setSeverity = (id, value) => setPolicy({ ...policy, severities: { ...policy.severities, [id]: value } });
  const splitList = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

  const save = async () => {
    setSaving(true);
    setSaved(null);
    const r = await invoke('savePolicy', { policy });
    setSaving(false);
    if (r.ok) {
      setPolicy(r.policy);
      setSaved({ ok: true });
      onSaved?.();
    } else setSaved({ ok: false, error: r.error });
  };

  return (
    <Stack space="space.300">
      <Stack space="space.100">
        <Heading size="small">Check severities</Heading>
        <Text>Block makes a failing check a NO-GO. Warn reports it without blocking. Off skips the check.</Text>
        {CHECK_ORDER.map((id) => (
          <Inline key={id} space="space.200" alignBlock="center">
            <Box xcss={xcss({ width: '320px' })}>
              <Text>{checkTitles?.[id] ?? id}</Text>
            </Box>
            <Box xcss={xcss({ width: '200px' })}>
              <Select
                inputId={`sev-${id}`}
                options={SEVERITY_OPTIONS}
                value={SEVERITY_OPTIONS.find((o) => o.value === policy.severities[id])}
                onChange={(o) => setSeverity(id, o.value)}
              />
            </Box>
          </Inline>
        ))}
      </Stack>
      <Box xcss={xcss({ maxWidth: '520px' })}>
      <Stack space="space.100">
        <Heading size="small">Rule details</Heading>
        <Label labelFor="highPriorities">High priorities</Label>
        <Textfield id="highPriorities" value={policy.highPriorities.join(', ')} onChange={(e) => setPolicy({ ...policy, highPriorities: splitList(e.target.value) })} />
        <HelperMessage>Comma-separated priority names that must not be open at release.</HelperMessage>
        <Label labelFor="acHeading">Acceptance criteria heading</Label>
        <Textfield id="acHeading" value={policy.acHeading} onChange={(e) => setPolicy({ ...policy, acHeading: e.target.value })} />
        <HelperMessage>Stories pass when their description has a heading or bold line starting with this text.</HelperMessage>
        <Label labelFor="forbiddenLabels">Forbidden labels</Label>
        <Textfield id="forbiddenLabels" value={policy.forbiddenLabels.join(', ')} onChange={(e) => setPolicy({ ...policy, forbiddenLabels: splitList(e.target.value) })} />
        <HelperMessage>Comma-separated labels that block a release.</HelperMessage>
      </Stack>
      </Box>
      <Inline space="space.100" alignBlock="center">
        <Button appearance="primary" onClick={save} isDisabled={saving}>
          {saving ? 'Saving…' : 'Save policy'}
        </Button>
        {saved?.ok && <Lozenge appearance="success">Saved. Re-run the gate to apply.</Lozenge>}
      </Inline>
      {saved && !saved.ok && <SectionMessage appearance="error" title="Not saved"><Text>{saved.error}</Text></SectionMessage>}
    </Stack>
  );
}

function App() {
  const [boot, setBoot] = useState({ loading: true });
  const [versionId, setVersionId] = useState(null);
  const [result, setResult] = useState(null);
  const [extra, setExtra] = useState({ history: [], audit: [] });
  const [busy, setBusy] = useState(false);
  const [seedResult, setSeedResult] = useState(null);
  const [waiveTarget, setWaiveTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const loadVersions = useCallback(async (preferId) => {
    const r = await invoke('getVersions');
    setBoot({ loading: false, ...r });
    if (r.ok && r.versions.length) {
      const pick = r.versions.find((v) => v.id === preferId) ?? r.versions.find((v) => !v.released) ?? r.versions[0];
      setVersionId(pick.id);
      return pick.id;
    }
    return null;
  }, []);

  const evaluate = useCallback(async (id) => {
    if (!id) return;
    setBusy(true);
    setActionError(null);
    const r = await invoke('evaluate', { versionId: id });
    setResult(r);
    const h = await invoke('getHistory', { versionId: id });
    if (h.ok) setExtra({ history: h.history, audit: h.audit });
    setBusy(false);
  }, []);

  useEffect(() => {
    loadVersions().then((id) => id && evaluate(id));
  }, [loadVersions, evaluate]);

  const seed = async () => {
    setBusy(true);
    setSeedResult(null);
    const r = await invoke('seedSample');
    setSeedResult(r);
    setBusy(false);
    if (r.ok) {
      // Jira's version list can trail a just-created version by a moment; retry briefly until it appears.
      let id = null;
      for (let attempt = 0; attempt < 6; attempt += 1) {
        id = await loadVersions(r.versionId);
        if (id === r.versionId) break;
        await new Promise((done) => setTimeout(done, 1000));
      }
      if (id) await evaluate(id);
    }
  };

  const reset = async () => {
    setConfirmReset(false);
    setBusy(true);
    setSeedResult(null);
    const r = await invoke('resetSample');
    setBusy(false);
    if (!r.ok) {
      setActionError(r.error);
      return;
    }
    setResult(null);
    setExtra({ history: [], audit: [] });
    setSeedResult({ ok: true, removed: r.deleted.length });
    const id = await loadVersions();
    if (id) await evaluate(id);
  };

  const submitWaiver = async () => {
    if (!reason.trim()) {
      setReasonError('A reason is required to waive a check.');
      return;
    }
    const r = await invoke('waive', { versionId, checkId: waiveTarget.id, reason });
    if (!r.ok) {
      setReasonError(r.error);
      return;
    }
    setWaiveTarget(null);
    setReason('');
    setReasonError(null);
    await evaluate(versionId);
  };

  const revoke = async (check) => {
    const r = await invoke('revokeWaiver', { versionId, checkId: check.id });
    if (!r.ok) setActionError(r.error);
    await evaluate(versionId);
  };

  if (boot.loading) return <Spinner size="large" label="Loading ShipGate" />;

  const versions = boot.ok ? boot.versions : [];
  const options = versions.map((v) => ({ label: `${v.name}${v.released ? ' (released)' : ''}`, value: v.id }));
  const selected = options.find((o) => o.value === versionId);

  const hasSample = versions.some((v) => v.name === SAMPLE_VERSION);
  const seedMessage = seedResult && seedResult.removed != null ? (
    <SectionMessage appearance="information" title="Sample data removed">
      <Text>Deleted {plural(seedResult.removed, '[Sample] issue')} and the version “{SAMPLE_VERSION}”.</Text>
    </SectionMessage>
  ) : seedResult && (
    <SectionMessage
      appearance={seedResult.ok ? (seedResult.alreadyExisted ? 'information' : 'success') : 'error'}
      title={seedResult.ok ? (seedResult.alreadyExisted ? 'Sample release already exists' : `Created ${seedResult.versionName}`) : 'Could not load the sample release'}
    >
      <Stack space="space.050">
        {seedResult.ok && seedResult.created.length > 0 && <Text>Created {seedResult.created.length} [Sample] issues: {seedResult.created.join(', ')}.</Text>}
        {!seedResult.ok && <Text>{seedResult.error}</Text>}
        {(seedResult.notes ?? []).filter((n) => n !== 'Sample release already exists').map((n) => <Text key={n}>{n}</Text>)}
      </Stack>
    </SectionMessage>
  );

  const gateTab = (
    <Stack space="space.200">
      {!boot.ok && (
        <SectionMessage appearance="error" title="ShipGate cannot read this project">
          <Text>{boot.error}</Text>
          <SectionMessageAction onClick={() => loadVersions()}>Retry</SectionMessageAction>
        </SectionMessage>
      )}
      {boot.ok && versions.length === 0 && (
        <EmptyState
          header="No fix versions yet"
          description="Create a version in Releases, or load a sample release: the fix version “ShipGate Sample 1.0” with 8 issues prefixed [Sample], including deliberate problems for the gate to catch."
          primaryAction={
            <Button appearance="primary" onClick={seed} isDisabled={busy}>
              {busy ? 'Loading sample…' : 'Load sample release'}
            </Button>
          }
        />
      )}
      {seedMessage}
      {versions.length > 0 && (
        <Inline space="space.100" alignBlock="end">
          <Box xcss={xcss({ width: '320px' })}>
            <Label labelFor="version">Fix version</Label>
            <Select inputId="version" options={options} value={selected} onChange={(o) => { setVersionId(o.value); evaluate(o.value); }} />
          </Box>
          <ButtonGroup>
            <Button appearance="primary" onClick={() => evaluate(versionId)} isDisabled={busy}>
              {result ? 'Re-run gate' : 'Evaluate'}
            </Button>
            {hasSample ? (
              <Button appearance="subtle" onClick={() => setConfirmReset(true)} isDisabled={busy}>
                Remove sample data
              </Button>
            ) : (
              <Button appearance="subtle" onClick={seed} isDisabled={busy}>
                Load sample release
              </Button>
            )}
          </ButtonGroup>
        </Inline>
      )}
      {busy && <Spinner label="Evaluating" />}
      {actionError && <SectionMessage appearance="error" title="Action failed"><Text>{actionError}</Text></SectionMessage>}
      {result && !result.ok && (
        <SectionMessage appearance={result.code === 'NO_VERSIONS' ? 'information' : 'error'} title={result.code === 'NO_VERSIONS' ? 'No versions yet' : 'Something went wrong'}>
          <Text>{result.error}</Text>
          <SectionMessageAction onClick={() => evaluate(versionId)}>Retry</SectionMessageAction>
        </SectionMessage>
      )}
      {result?.ok && !busy && (
        <Stack space="space.200">
          <VerdictBanner result={result} />
          {result.truncated && (
            <SectionMessage appearance="warning" title="Large release">
              <Text>Only the first 300 issues were evaluated.</Text>
            </SectionMessage>
          )}
          {[
            ['Blocking', 'fail', 'removed'],
            ['Warnings', 'warn', 'warning'],
            ['Waived', 'waived', 'primary'],
          ].map(([title, st, appearance]) => {
            const group = result.checks.filter((c) => c.status === st);
            return (
              <Section key={st} title={title} count={group.length} appearance={appearance}>
                {group.map((c) => (
                  <CheckCard key={c.id} check={c} busy={busy} onWaive={(check) => { setWaiveTarget(check); setReason(''); setReasonError(null); }} onRevoke={revoke} />
                ))}
              </Section>
            );
          })}
          <Section title="Passing" count={result.checks.filter((c) => c.status === 'pass' || c.status === 'skipped').length} appearance="success">
            <PassingTable checks={result.checks.filter((c) => c.status === 'pass' || c.status === 'skipped')} />
          </Section>
          <Heading size="small">Readiness trend</Heading>
          <History history={extra.history} />
          <Heading size="small">Waiver audit log</Heading>
          <AuditLog audit={extra.audit} checkTitles={boot.checkTitles} />
          <Text color="color.text.subtlest">
            Evaluated {fmtTime(result.evaluatedAt)} · {plural(result.issueCount, 'issue')} · policy for {result.projectKey}
          </Text>
          <Text color="color.text.subtlest">
            Ask Release Captain in Rovo: “Can we ship {result.version.name}?” Coding agents get the same verdict through the check_release_gate MCP tool.
          </Text>
        </Stack>
      )}
    </Stack>
  );

  return (
    <Stack space="space.300">
      <Stack space="space.050">
        <Heading size="large">ShipGate</Heading>
        <Text color="color.text.subtle">Deterministic go/no-go rules for every fix version. One verdict, served here, to Rovo’s Release Captain, and to coding agents over MCP.</Text>
      </Stack>
      <Tabs id="shipgate-tabs">
        <TabList>
          <Tab>Gate</Tab>
          <Tab>Policy settings</Tab>
        </TabList>
        <TabPanel>
          <Box xcss={xcss({ paddingTop: 'space.200', width: '100%' })}>{gateTab}</Box>
        </TabPanel>
        <TabPanel>
          <Box xcss={xcss({ paddingTop: 'space.200', width: '100%' })}>
            <SettingsTab checkTitles={boot.checkTitles} />
          </Box>
        </TabPanel>
      </Tabs>
      <ModalTransition>
        {waiveTarget && (
          <Modal onClose={() => setWaiveTarget(null)}>
            <ModalHeader>
              <ModalTitle>Waive “{waiveTarget.title}”</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <Stack space="space.100">
                <Text>The waiver is recorded with your name, the time and your reason, and appears in the audit log.</Text>
                <Label labelFor="waiver-reason">
                  Reason <RequiredAsterisk />
                </Label>
                <TextArea id="waiver-reason" value={reason} onChange={(e) => { setReason(e.target.value); setReasonError(null); }} placeholder="Why is this risk acceptable for this release?" />
                {reasonError && <ErrorMessage>{reasonError}</ErrorMessage>}
              </Stack>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setWaiveTarget(null)}>Cancel</Button>
              <Button appearance="primary" onClick={submitWaiver}>Record waiver</Button>
            </ModalFooter>
          </Modal>
        )}
      </ModalTransition>
      <ModalTransition>
        {confirmReset && (
          <Modal onClose={() => setConfirmReset(false)}>
            <ModalHeader>
              <ModalTitle appearance="danger">Remove sample data?</ModalTitle>
            </ModalHeader>
            <ModalBody>
              <Text>This deletes every issue in this project labelled shipgate-sample whose summary starts with [Sample], and the version “{SAMPLE_VERSION}”. Your other issues and versions are not touched. Deleted issues cannot be restored.</Text>
            </ModalBody>
            <ModalFooter>
              <Button appearance="subtle" onClick={() => setConfirmReset(false)}>Cancel</Button>
              <Button appearance="danger" onClick={reset}>Remove sample data</Button>
            </ModalFooter>
          </Modal>
        )}
      </ModalTransition>
    </Stack>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
