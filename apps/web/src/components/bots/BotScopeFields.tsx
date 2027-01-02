import { Input } from "../ui/input";
import { setBotBrief, toggleBotProject } from "@t3tools/client-runtime/project-bots";
import type { BotScope, EnvironmentId, ProjectId } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { CrownIcon } from "lucide-react";
import { useProjects } from "~/state/entities";
import { useEnvironment } from "~/state/environments";
import { Label } from "../ui/label";
import { Select, SelectTrigger, SelectPopup, SelectItem, SelectValue } from "../ui/select";
import { Switch } from "../ui/switch";

export function BotScopeFields({
  environmentId,
  primary,
  onPrimary,
  scope,
  onChange,
  disabled,
}: {
  environmentId: EnvironmentId;
  primary: ProjectId;
  onPrimary?: ((id: ProjectId) => void) | undefined;
  scope: BotScope;
  onChange: (scope: BotScope) => void;
  disabled: boolean;
}) {
  const gt = useGT();
  const supported = useEnvironment(environmentId)?.serverConfig?.environment.capabilities.botScopes;
  const projects = useProjects().filter((p) => p.environmentId === environmentId && !p.archivedAt);
  const others = projects.filter((p) => !p.isScratch && p.id !== primary);
  if (!supported) return null;
  return (
    <div className="grid gap-3">
      {scope.chiefOfStaff && (
        <div className="grid gap-3">
          <div className="flex items-center gap-2 text-sm font-medium">
            <CrownIcon className="size-4 text-warning" />
            {gt`Chief of Staff`}
          </div>
          <p className="text-xs text-muted-foreground">{gt`Coordinates bots across all projects and can change their models.`}</p>
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="team-monitor">{gt`Monitor failures and stalled bots`}</Label>
            <Switch
              id="team-monitor"
              disabled={disabled}
              checked={!!scope.monitorTeam}
              onCheckedChange={(monitorTeam) => onChange({ ...scope, monitorTeam })}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="team-brief">{gt`Daily team brief`}</Label>
            <Switch
              id="team-brief"
              disabled={disabled}
              checked={scope.briefTime !== undefined}
              onCheckedChange={(enabled) => onChange(setBotBrief(scope, enabled))}
            />
          </div>
          {scope.briefTime !== undefined && (
            <Input
              type="time"
              aria-label={gt`Daily team brief`}
              disabled={disabled}
              value={scope.briefTime}
              onChange={(event) => onChange({ ...scope, briefTime: event.currentTarget.value })}
            />
          )}
          <p className="text-xs text-muted-foreground">{gt`Automatic check-ins use your provider quota. Times follow the environment’s time zone.`}</p>
        </div>
      )}
      {onPrimary && !scope.chiefOfStaff && (
        <div className="grid gap-1.5">
          <Label htmlFor="primary-project">{gt`Starting project`}</Label>
          <Select
            value={primary}
            disabled={disabled}
            onValueChange={(id) => {
              const project = projects.find((p) => p.id === id);
              if (project) onPrimary(project.id);
            }}
          >
            <SelectTrigger id="primary-project" className="w-full">
              <SelectValue>
                {projects.find((p) => p.id === primary && !p.isScratch)?.title ?? gt`No project`}
              </SelectValue>
            </SelectTrigger>
            <SelectPopup>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.isScratch ? gt`No project` : p.title}
                </SelectItem>
              ))}
            </SelectPopup>
          </Select>
        </div>
      )}
      {!scope.chiefOfStaff && others.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-medium">
            {gt`Additional projects`} ·{" "}
            {others.filter((p) => scope.additionalProjectIds?.includes(p.id)).length}
          </summary>
          <div className="mt-2 grid max-h-36 gap-2 overflow-y-auto">
            {others.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={scope.additionalProjectIds?.includes(p.id) ?? false}
                  onChange={() => onChange(toggleBotProject(scope, p.id))}
                />
                <span className="truncate">{p.title}</span>
              </label>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
