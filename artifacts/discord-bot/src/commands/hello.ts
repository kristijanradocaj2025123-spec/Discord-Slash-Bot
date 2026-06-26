import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  InteractionContextType,
  ApplicationIntegrationType,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("hello")
  .setDescription("Says hello to you or another user")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .addUserOption((option) =>
    option.setName("user").setDescription("The user to greet (defaults to you)").setRequired(false)
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const target = interaction.options.getUser("user") ?? interaction.user;
  const isSelf = target.id === interaction.user.id;
  const message = isSelf
    ? `👋 Hello, ${interaction.user}! Hope you're having a great day!`
    : `👋 Hey ${interaction.user}, saying hello to ${target}!`;
  await interaction.reply(message);
}
