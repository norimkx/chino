import {
  addReactionRole,
  listReactionRole,
  removeReactionRole,
} from "@/domain/service/reactionRoleService";
import { SlashCommand } from "@/types/chino";
import {
  ChatInputCommandInteraction,
  InteractionContextType,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from "discord.js";

export const command: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName("reactionrole")
    .setDescription("Configure reaction roles")
    .addSubcommand((subcommand) =>
      subcommand
        .setName("add")
        .setDescription("Add a reaction role")
        .addRoleOption((option) =>
          option.setName("role").setDescription("Role").setRequired(true),
        )
        .addStringOption((option) =>
          option
            .setName("message_id")
            .setDescription("Message ID")
            .setRequired(true),
        )
        .addStringOption((option) =>
          option.setName("emoji").setDescription("Emoji").setRequired(true),
        )
        .addBooleanOption((option) =>
          option
            .setName("secret")
            .setDescription(
              "Remove a reaction after adding a role or not (default: False)",
            ),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("remove")
        .setDescription("Remove a reaction role")
        .addRoleOption((option) =>
          option.setName("role").setDescription("Role").setRequired(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName("list")
        .setDescription("Check the list of reaction roles"),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .setContexts(
      InteractionContextType.Guild,
      InteractionContextType.PrivateChannel,
    ),
  execute: async (interaction: ChatInputCommandInteraction) => {
    if (interaction.options.getSubcommand() === "add") {
      await addReactionRole(interaction);
    } else if (interaction.options.getSubcommand() === "remove") {
      await removeReactionRole(interaction);
    } else if (interaction.options.getSubcommand() === "list") {
      await listReactionRole(interaction);
    }
  },
};
