import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  InteractionContextType,
  ApplicationIntegrationType,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("say")
  .setDescription("Send a message in the current channel or DM")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .addStringOption((o) =>
    o.setName("message").setDescription("The message to send").setRequired(true)
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const message = interaction.options.getString("message", true);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const ch = interaction.channel as any;

  if (!ch || typeof ch.send !== "function") {
    await interaction.reply({ content: "❌ Can't send here.", ephemeral: true });
    return;
  }

  try {
    await ch.send(message);
    await interaction.reply({ content: "✅ Sent!", ephemeral: true });
  } catch {
    await interaction.reply({
      content: "❌ Failed to send — Discord may not allow the bot to write in this chat.",
      ephemeral: true,
    });
  }
}
