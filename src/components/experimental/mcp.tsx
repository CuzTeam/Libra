"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { CopyIcon, EyeIcon, EyeOffIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useApp } from "@/components/app-context";
import type { ExperimentalFeature } from "@/components/experimental/feature";
import {
  MCP_PROTOCOL,
  mcpAuthorizationHeader,
  mcpServerUrl,
} from "@/lib/mcp-bearer";
import { notifyError, notifySuccess } from "@/lib/notify";

function CopyButton({ value, label }: { value: string; label: string }) {
  async function copy() {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      notifySuccess("mcp", `已复制${label}`);
    } catch (error: unknown) {
      notifyError("mcp", "复制失败，请手动选择文本", error);
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={copy} disabled={!value}>
      <CopyIcon data-icon="inline-start" />
      复制
    </Button>
  );
}

function Field({
  label,
  value,
  display,
  action,
}: {
  label: string;
  value: string;
  display?: string;
  action?: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      <pre className="max-h-40 overflow-auto rounded-lg bg-muted p-3 text-xs break-all whitespace-pre-wrap">
        {display ?? (value || "—")}
      </pre>
      <div className="flex gap-2">
        {action}
        <CopyButton value={value} label={label} />
      </div>
    </div>
  );
}

function McpPanel() {
  const { credential } = useApp();
  const [revealed, setRevealed] = useState(false);
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const server = origin ? mcpServerUrl(origin) : "";
  const header = credential ? mcpAuthorizationHeader(credential) : "";

  return (
    <Card>
      <CardHeader>
        <CardTitle>MCP</CardTitle>
        <CardDescription>
          把下面三项填进 MCP 客户端。服务支持搜索教材、查看详情和下载 PDF。Header 使用当前登录凭据的 Base64 Bearer。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <Field label="MCP Server" value={server} />
        <Field label="Protocol" value={MCP_PROTOCOL} />
        <Field
          label="Header"
          value={header}
          display={
            header
              ? revealed
                ? header
                : "Authorization: Bearer ••••••••"
              : "登录后生成"
          }
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRevealed((value) => !value)}
              disabled={!header}
            >
              {revealed ? <EyeOffIcon data-icon="inline-start" /> : <EyeIcon data-icon="inline-start" />}
              {revealed ? "隐藏" : "显示"}
            </Button>
          }
        />
      </CardContent>
    </Card>
  );
}

export const mcpFeature: ExperimentalFeature = {
  id: "mcp",
  label: "MCP",
  description: "MCP Server、Streamable 协议和 Header",
  Panel: McpPanel,
};
