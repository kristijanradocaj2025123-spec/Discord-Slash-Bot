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
  const canChannelSend = ch && typeof ch.send === "function";

  if (canChannelSend) {
    try {
      await ch.send(message);
      await interaction.reply({ content: "✅ Poslano!", ephemeral: true });
    } catch {
      // channel.send failed (e.g. no perms) — fall through to followUp
      await interaction.followUp({ content: message, ephemeral: false });
      await interaction.reply({ content: "✅ Poslano!", ephemeral: true });
    }
  } else {
    // user-to-user DM or inaccessible channel — use followUp (visible to everyone)
    await interaction.reply({ content: "✅ Poslano!", ephemeral: true });
    await interaction.followUp({ content: message, ephemeral: false });
  }
}
