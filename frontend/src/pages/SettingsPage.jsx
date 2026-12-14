import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bot,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Palette,
  Plus,
  Trash2,
  User
} from 'lucide-react';
import { authApi, credentialsApi, extractErrorMessage } from '../lib/api';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/useThemeStore';
import { toast } from '../store/useToastStore';
import ConfirmDialog from '../components/ConfirmDialog';

const SECTIONS = [
  { id: 'credentials', label: 'Credentials Vault', icon: KeyRound },
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'appearance', label: 'Appearance & Agent', icon: Palette },
  { id: 'security', label: 'Account Security', icon: Lock }
];

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const { user, setUser } = useAuthStore();
  const { theme, setTheme, agentPrefs, setAgentPrefs } = useThemeStore();

  const [activeSection, setActiveSection] = useState('credentials');
  const [profileName, setProfileName] = useState(user?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Credential form state (autofill-isolated)
  const [credName, setCredName] = useState('');
  const [credProvider, setCredProvider] = useState('telegram');
  const [botToken, setBotToken] = useState('');
  const [chatId, setChatId] = useState('');
  const [geminiKey, setGeminiKey] = useState('');
  const [headerJson, setHeaderJson] = useState('{"Authorization": "Bearer ..."}');
  const [showSecret, setShowSecret] = useState(false);
  const [deleteCredTarget, setDeleteCredTarget] = useState(null);

  const { data: credsData } = useQuery({
    queryKey: ['credentials'],
    queryFn: () => credentialsApi.list()
  });

  const profileMutation = useMutation({
    mutationFn: () => authApi.updateProfile({ name: profileName }),
    onSuccess: (res) => {
      setUser(res.user);
      toast.success('Profile updated.');
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const passwordMutation = useMutation({
    mutationFn: () => authApi.changePassword({ currentPassword, newPassword }),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Password updated successfully.');
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const addCredMutation = useMutation({
    mutationFn: credentialsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['credentials'] });
      queryClient.invalidateQueries({ queryKey: ['integrations-status'] });
      setCredName('');
      setBotToken('');
      setChatId('');
      setGeminiKey('');
      toast.success('Encrypted credential stored.');
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const deleteCredMutation = useMutation({
    mutationFn: credentialsApi.remove,
    onSuccess: () => {
      setDeleteCredTarget(null);
      queryClient.invalidateQueries({ queryKey: ['credentials'] });
      queryClient.invalidateQueries({ queryKey: ['integrations-status'] });
      toast.success('Credential deleted.');
    },
    onError: (err) => toast.error(extractErrorMessage(err))
  });

  const handleAddCredential = (e) => {
    e.preventDefault();
    if (!credName.trim()) {
      toast.error('Credential name is required.');
      return;
    }

    let secretPayload = {};
    if (credProvider === 'telegram') {
      if (!botToken.trim() || !chatId.trim()) {
        toast.error('Both Bot Token and Chat ID are required.');
        return;
      }
      secretPayload = { botToken: botToken.trim(), chatId: chatId.trim() };
    } else if (['gemini', 'serper', 'serpapi', 'jsearch'].includes(credProvider)) {
      if (!geminiKey.trim()) {
        toast.error('API key is required.');
        return;
      }
      secretPayload = { apiKey: geminiKey.trim() };
    } else {
      try {
        secretPayload = JSON.parse(headerJson || '{}');
      } catch {
        toast.error('Credential JSON is invalid.');
        return;
      }
    }
    addCredMutation.mutate({ name: credName.trim(), provider: credProvider, data: secretPayload });
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    if (!currentPassword || newPassword.length < 8) {
      toast.error('New password must be at least 8 characters.');
      return;
    }
    passwordMutation.mutate();
  };

  const credentials = credsData?.credentials || [];

  // Shared attributes to prevent browser password-manager autofill on API tokens & Chat IDs
  const noAutofillProps = {
    autoComplete: 'new-password',
    'data-lpignore': 'true',
    'data-1p-ignore': 'true',
    'data-form-type': 'other',
    spellCheck: false,
    readOnly: true,
    onFocus: (e) => e.currentTarget.removeAttribute('readonly')
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">Settings & Credentials</h1>
        <p className="text-xs text-zinc-400">
          Manage your AES-256-GCM encrypted credentials vault, agent defaults, appearance, and account security.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Logical Section Navigation */}
        <aside className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
          {SECTIONS.map((sec) => {
            const Icon = sec.icon;
            const active = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`flex shrink-0 items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
                  active
                    ? 'border-indigo-500/30 bg-indigo-500/10 text-indigo-400'
                    : 'border-transparent text-zinc-400 hover:bg-surface-1 hover:text-zinc-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{sec.label}</span>
              </button>
            );
          })}
        </aside>

        <div className="lg:col-span-3 space-y-5">
          {activeSection === 'credentials' && (
            <section className="rounded-xl border border-borderc bg-surface-1 p-5 space-y-4">
              <div>
                <h2 className="text-sm font-semibold">Encrypted Credentials Vault</h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Secrets are encrypted with AES-256-GCM before storage and never returned in API responses or logs.
                </p>
              </div>

              <form
                autoComplete="off"
                onSubmit={handleAddCredential}
                className="grid grid-cols-1 gap-3.5 rounded-xl border border-borderc bg-surface-0 p-4 sm:grid-cols-2"
              >
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">Credential Label</label>
                  <input
                    type="text"
                    name="cred_label"
                    required
                    value={credName}
                    onChange={(e) => setCredName(e.target.value)}
                    placeholder="Personal Telegram Bot"
                    {...noAutofillProps}
                    autoComplete="off"
                    className="w-full rounded-lg border border-borderc bg-surface-1 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">Provider</label>
                  <select
                    value={credProvider}
                    onChange={(e) => setCredProvider(e.target.value)}
                    className="w-full rounded-lg border border-borderc bg-surface-1 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="telegram">Telegram Bot</option>
                    <option value="gemini">Google Gemini API</option>
                    <option value="serper">Serper.dev (LinkedIn / Naukri / Glassdoor Search)</option>
                    <option value="serpapi">SerpAPI (Google Jobs)</option>
                    <option value="jsearch">JSearch (RapidAPI)</option>
                    <option value="http_header">HTTP Header</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>

                {credProvider === 'telegram' && (
                  <>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                        Bot Token
                      </label>
                      <div className="relative">
                        <input
                          type={showSecret ? 'text' : 'password'}
                          name="cred_telegram_bot_token"
                          required
                          value={botToken}
                          onChange={(e) => setBotToken(e.target.value)}
                          placeholder="123456789:AAH..."
                          {...noAutofillProps}
                          className="w-full rounded-lg border border-borderc bg-surface-1 px-3 py-2 pr-9 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowSecret((v) => !v)}
                          aria-label={showSecret ? 'Hide token' : 'Reveal token'}
                          className="absolute right-2.5 top-2 text-zinc-400 hover:text-zinc-200"
                        >
                          {showSecret ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                        Chat ID
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        name="cred_telegram_chat_id"
                        required
                        value={chatId}
                        onChange={(e) => setChatId(e.target.value)}
                        placeholder="e.g. 987654321"
                        {...noAutofillProps}
                        autoComplete="off"
                        className="w-full rounded-lg border border-borderc bg-surface-1 px-3 py-2 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  </>
                )}

                {['gemini', 'serper', 'serpapi', 'jsearch'].includes(credProvider) && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                      {credProvider === 'gemini'
                        ? 'Gemini API Key'
                        : credProvider === 'serper'
                        ? 'Serper.dev X-API-KEY'
                        : credProvider === 'serpapi'
                        ? 'SerpAPI Key'
                        : 'RapidAPI Key (JSearch)'}
                    </label>
                    <div className="relative">
                      <input
                        type={showSecret ? 'text' : 'password'}
                        name={`cred_${credProvider}_api_key`}
                        required
                        value={geminiKey}
                        onChange={(e) => setGeminiKey(e.target.value)}
                        placeholder={credProvider === 'gemini' ? 'AIza...' : 'Paste API key...'}
                        {...noAutofillProps}
                        className="w-full rounded-lg border border-borderc bg-surface-1 px-3 py-2 pr-9 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSecret((v) => !v)}
                        aria-label={showSecret ? 'Hide API key' : 'Reveal API key'}
                        className="absolute right-2.5 top-2 text-zinc-400 hover:text-zinc-200"
                      >
                        {showSecret ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                )}

                {['http_header', 'custom'].includes(credProvider) && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-medium text-zinc-400">Secret JSON</label>
                    <textarea
                      rows={2}
                      value={headerJson}
                      onChange={(e) => setHeaderJson(e.target.value)}
                      className="w-full rounded-lg border border-borderc bg-surface-1 p-2.5 font-mono text-xs focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                )}

                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={addCredMutation.isPending}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                  >
                    {addCredMutation.isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    Store Encrypted Credential
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {credentials.length === 0 ? (
                  <p className="py-4 text-center text-xs text-zinc-500">No user credentials stored yet.</p>
                ) : (
                  credentials.map((c) => (
                    <div
                      key={c._id}
                      className="flex items-center justify-between rounded-lg border border-borderc bg-surface-0 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium">
                          {c.name}
                          <span className="ml-2 rounded border border-borderc px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                            {c.provider}
                          </span>
                        </p>
                        <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-500">
                          {JSON.stringify(c.maskedPreview)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeleteCredTarget(c)}
                        aria-label="Delete credential"
                        className="rounded p-1.5 text-zinc-400 hover:bg-rose-500/10 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          {activeSection === 'profile' && (
            <section className="rounded-xl border border-borderc bg-surface-1 p-5 space-y-4">
              <h2 className="text-sm font-semibold">Profile Details</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">Display Name</label>
                  <input
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full rounded-lg border border-borderc bg-surface-0 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">Email</label>
                  <input
                    type="text"
                    disabled
                    value={user?.email || ''}
                    className="w-full rounded-lg border border-borderc bg-surface-0 px-3 py-2 text-xs opacity-60"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">Role</label>
                  <input
                    type="text"
                    disabled
                    value={user?.role || 'user'}
                    className="w-full rounded-lg border border-borderc bg-surface-0 px-3 py-2 font-mono text-xs opacity-60"
                  />
                </div>
              </div>
              <button
                type="button"
                disabled={profileMutation.isPending}
                onClick={() => profileMutation.mutate()}
                className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                Save Profile
              </button>
            </section>
          )}

          {activeSection === 'appearance' && (
            <section className="rounded-xl border border-borderc bg-surface-1 p-5 space-y-5">
              <div>
                <h2 className="text-sm font-semibold">Appearance & Default Agent Preferences</h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Customize workspace theme and default limits applied to new Autonomous Agent nodes.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">Theme</label>
                  <select
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                    className="w-full rounded-lg border border-borderc bg-surface-0 px-3 py-2 text-xs"
                  >
                    <option value="dark">Dark (Default)</option>
                    <option value="light">Light</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                    Default Max Iterations (1–10)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={agentPrefs.defaultMaxIterations}
                    onChange={(e) =>
                      setAgentPrefs({ ...agentPrefs, defaultMaxIterations: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-borderc bg-surface-0 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">
                    Default Max Tool Calls (1–25)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={agentPrefs.defaultMaxToolCalls}
                    onChange={(e) =>
                      setAgentPrefs({ ...agentPrefs, defaultMaxToolCalls: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-borderc bg-surface-0 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-borderc bg-surface-0 p-3 text-[11px] text-zinc-400">
                <Bot className="h-4 w-4 text-indigo-400 shrink-0" />
                <span>Preferences are stored locally and applied in the Visual Workflow Builder.</span>
              </div>
            </section>
          )}

          {activeSection === 'security' && (
            <section className="rounded-xl border border-borderc bg-surface-1 p-5 space-y-4">
              <div>
                <h2 className="text-sm font-semibold">Account Security</h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  Update your password. Minimum 8 characters required.
                </p>
              </div>
              <form onSubmit={handlePasswordSubmit} className="max-w-sm space-y-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">Current Password</label>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full rounded-lg border border-borderc bg-surface-0 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-400">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-lg border border-borderc bg-surface-0 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={passwordMutation.isPending}
                  className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  Update Password
                </button>
              </form>
            </section>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteCredTarget)}
        title="Delete Credential?"
        description={`Remove "${deleteCredTarget?.name}" from your encrypted vault? Workflows referencing it will no longer have access.`}
        confirmLabel="Delete Credential"
        loading={deleteCredMutation.isPending}
        onCancel={() => setDeleteCredTarget(null)}
        onConfirm={() => deleteCredMutation.mutate(deleteCredTarget._id)}
      />
    </div>
  );
}
