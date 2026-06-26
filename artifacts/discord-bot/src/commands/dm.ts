import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  InteractionContextType,
  ApplicationIntegrationType,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("dm")
  .setDescription("Send a direct message to a user")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall)
  .addUserOption((o) =>
    o.setName("user").setDescription("The user to DM").setRequired(true)
  )
  .addStringOption((o) =>
    o.setName("message").setDescription("The message to send").setRequired(true)
  )
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages);

export async function execute(interaction: ChatInputCommandInteraction) {
  const target = interaction.options.getUser("user", true);
  const message = interaction.options.getString("message", true);

  if (target.bot) {
    await interaction.reply({ content: "❌ You can't DM other bots.", ephemeral: true });
    return;
  }

  if (target.id === interaction.client.user?.id) {
    await interaction.reply({ content: "❌ I can't DM myself!", ephemeral: true });
    return;
  }

  const origin = interaction.guild?.name ?? "a DM with the bot";

  try {
    const dmChannel = await target.createDM();
    await dmChannel.send(
      `📨 **Message from ${interaction.user.tag}** (via ${origin}):\n\n${message}`
    );
    await interaction.reply({
      content: `✅ DM sent to **${target.tag}**!`,
      ephemeral: true,
    });
  } catch {
    await interaction.reply({
      content: `❌ Couldn't DM **${target.tag}** — they may have DMs disabled or have blocked the bot.`,
      ephemeral: true,
    });
  }
}
