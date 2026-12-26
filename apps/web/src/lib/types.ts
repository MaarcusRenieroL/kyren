export type Member = {
  organizationId: string;
  userId: string;
  role: "member" | "admin" | "owner";
  createdAt: Date;
  id: string;
  user: {
    id: string;
    name: string;
    email: string;
    image: string | undefined;
  };
};

export type ProjectDetail = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  status: string;
  visibility?: "organization" | "team" | "private";
  createdAt: Date;
  updatedAt: Date;
  createdById?: string | null;
  owner: string;
  taskKeyPrefix?: string | null;
  teamId?: string | null;
  teamName?: string | null;
  teamColor?: string | null;
  openTasks: number;
  totalTasks: number;
  totalDocs: number;
  totalMembers: number;
  capabilities?: {
    tasks: boolean;
    docs: boolean;
    chat: boolean;
  };
};
