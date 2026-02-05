import { prisma } from "@/domain/prisma";
import { getLogger } from "@/lib/context";
import { ReactionRole } from "@prisma/client";

let reactionRoles: ReactionRole[] | undefined;

export const fetchReactionRoles = async (): Promise<ReactionRole[]> => {
  reactionRoles = await prisma.reactionRole.findMany();
  getLogger().info(
    { count: reactionRoles.length },
    "Fetched reaction roles from database.",
  );
  return reactionRoles;
};

export const loadReactionRoles = async (): Promise<ReactionRole[]> => {
  return reactionRoles ?? (await fetchReactionRoles());
};
