import React from 'react';
import {
  Bot,
  CalendarClock,
  Clock,
  Cpu,
  Filter,
  GitBranch,
  Globe,
  Play,
  Plug,
  Send,
  ShieldCheck,
  Sparkles,
  Webhook,
  Workflow
} from 'lucide-react';

const ICON_MAP = {
  manualTrigger: Play,
  scheduleTrigger: CalendarClock,
  webhookTrigger: Webhook,
  httpRequest: Globe,
  aiAgent: Sparkles,
  autonomousAgent: Bot,
  condition: GitBranch,
  dataTransform: Workflow,
  filter: Filter,
  delay: Clock,
  humanApproval: ShieldCheck,
  mcpTool: Plug,
  telegram: Send
};

export default function NodeIcon({ type, className = 'h-4 w-4' }) {
  const Icon = ICON_MAP[type] || Cpu;
  return <Icon className={className} />;
}
