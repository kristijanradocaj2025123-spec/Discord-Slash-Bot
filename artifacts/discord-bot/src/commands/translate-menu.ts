import {
  ContextMenuCommandBuilder,
  ApplicationCommandType,
  MessageContextMenuCommandInteraction,
  InteractionContextType,
  ApplicationIntegrationType,
} from "discord.js";
import { translate } from "./t.js";

export const data = new ContextMenuCommandBuilder()
  .setName("Prevedi na HR")
  .setType(ApplicationCommandType.Message)
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall);

export async function execute(interaction: MessageContextMenuCommandInteraction) {
  const text = interaction.targetMessage.content;

  if (!text) {
    await interaction.reply({ content: "❌ Ta poruka nema teksta.", ephemeral: true });
    return;
  }

  await interaction.deferReply();

  try {
    const translated = await translate(text, "hr");
    await interaction.editReply(`🌍 ${translated}`);
  } catch {
    await interaction.editReply("❌ Prijevod nije uspio.");
  }
}
