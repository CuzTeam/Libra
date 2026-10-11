"use client";

import { useState } from "react";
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
import { encodeMcpBearer } from "@/lib/mcp-bearer";
import { notifyError, notifySuccess } from "@/lib/notify";

function McpPanel() {
  const { credential } = useApp();
  const [revealed, setRevealed] = useState(false);
  const bearer = credential ? encodeMcpBearer(credential) : "";

  async function copyBearer() {
    if (!bearer) return;
    try {
      await navigator.clipboard.writeText(bearer);
      notifySuccess("mcp", "已复制 MCP Bearer");
    } catch (error: unknown) {
      notifyError("mcp", "复制失败，请手动选择文本", error);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>MCP</CardTitle>
        <CardDescription>
          将当前登录凭据编码为 Base64，作为 MCP 请求的 Bearer Token。
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <p className="text-sm font-medium">Bearer Token</p>
          <pre className="max-h-40 overflow-auto rounded-lg bg-muted p-3 text-xs break-all whitespace-pre-wrap">
            {bearer
              ? revealed
                ? bearer
                : "•".repeat(Math.min(bearer.length, 48))
              : "登录后生成"}
          </pre>
          <p className="text-xs text-muted-foreground">
            编码内容是 <code>access_token</code> 与 <code>mac_key</code> 的 JSON。请求头使用{" "}
            <code>Authorization: Bearer &lt;token&gt;</code>。
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => setRevealed((value) => !value)}
            disabled={!bearer}
          >
            {revealed ? <EyeOffIcon data-icon="inline-start" /> : <EyeIcon data-icon="inline-start" />}
            {revealed ? "隐藏" : "显示"}
          </Button>
          <Button onClick={copyBearer} disabled={!bearer}>
            <CopyIcon data-icon="inline-start" />
            复制 Bearer
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export const mcpFeature: ExperimentalFeature = {
  id: "mcp",
  label: "MCP",
  description: "把登录凭据编码成 MCP Bearer",
  Panel: McpPanel,
};
