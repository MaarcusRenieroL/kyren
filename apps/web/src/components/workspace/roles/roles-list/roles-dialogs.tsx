import { useState, type FC } from "react";
import { Button } from "@kyren/ui/shadcn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kyren/ui/shadcn/dialog";
import { Input } from "@kyren/ui/shadcn/input";
import { Label } from "@kyren/ui/shadcn/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@kyren/ui/shadcn/select";
import type { RoleRow } from "./types";

type CreateRoleDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  onNameChange: (value: string) => void;
  scope: "organization" | "team" | "project";
  onScopeChange: (scope: "organization" | "team" | "project") => void;
  onCreate: () => Promise<void>;
};

export const CreateRoleDialog: FC<CreateRoleDialogProps> = ({
  open,
  onOpenChange,
  name,
  onNameChange,
  scope,
  onScopeChange,
  onCreate,
}) => {
  const [submitting, setSubmitting] = useState(false);

  const handleCreate = async () => {
    setSubmitting(true);
    try {
      await onCreate();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) onOpenChange(nextOpen);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New role</DialogTitle>
          <DialogDescription>
            Name the role and choose where it can be assigned. You pick its
            permissions next.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="role-name">Name</Label>
            <Input
              id="role-name"
              value={name}
              onChange={(event) => onNameChange(event.target.value)}
              placeholder="Viewer plus comment"
            />
          </div>
          <div className="space-y-2">
            <Label>Scope</Label>
            <Select
              value={scope}
              onValueChange={(value) =>
                onScopeChange(value as "organization" | "team" | "project")
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="organization">Organization</SelectItem>
                <SelectItem value="team">Team</SelectItem>
                <SelectItem value="project">Project</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={submitting}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            loading={submitting}
            disabled={name.trim().length < 2 || submitting}
            onClick={handleCreate}
          >
            Create role
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

type CloneRoleDialogProps = {
  cloning: RoleRow | null;
  onClose: () => void;
  name: string;
  onNameChange: (value: string) => void;
  onClone: () => Promise<void>;
};

export const CloneRoleDialog: FC<CloneRoleDialogProps> = ({
  cloning,
  onClose,
  name,
  onNameChange,
  onClone,
}) => {
  const [submitting, setSubmitting] = useState(false);

  const handleClone = async () => {
    setSubmitting(true);
    try {
      await onClone();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={Boolean(cloning)}
      onOpenChange={(open) => !open && !submitting && onClose()}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clone {cloning?.name}</DialogTitle>
          <DialogDescription>
            The copy starts with the same permissions (owner-only ones are left
            out).
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="clone-name">Name</Label>
          <Input
            id="clone-name"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={submitting} onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={submitting}
            disabled={name.trim().length < 2 || submitting}
            onClick={handleClone}
          >
            Clone role
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

type DeleteRoleDialogProps = {
  deleting: RoleRow | null;
  onClose: () => void;
  onDelete: () => Promise<void>;
};

export const DeleteRoleDialog: FC<DeleteRoleDialogProps> = ({
  deleting,
  onClose,
  onDelete,
}) => {
  const [submitting, setSubmitting] = useState(false);

  const handleDelete = async () => {
    setSubmitting(true);
    try {
      await onDelete();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={Boolean(deleting)}
      onOpenChange={(open) => !open && !submitting && onClose()}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {deleting?.name}?</DialogTitle>
          <DialogDescription>
            {deleting && deleting.assignmentCount > 0
              ? `This role is assigned ${deleting.assignmentCount} time${deleting.assignmentCount === 1 ? "" : "s"}. Remove those assignments first.`
              : "This cannot be undone."}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" disabled={submitting} onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            loading={submitting}
            disabled={
              submitting || Boolean(deleting && deleting.assignmentCount > 0)
            }
            onClick={handleDelete}
          >
            Delete role
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
