import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  InteractionContextType,
  ApplicationIntegrationType,
} from "discord.js";

const NUMBER_EMOJIS = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"];

export const data = new SlashCommandBuilder()
  .setName("poll")
  .setDescription("Create a poll with up to 5 options")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .addStringOption((o) => o.setName("question").setDescription("The poll question").setRequired(true))
  .addStringOption((o) => o.setName("option1").setDescription("First option").setRequired(true))
  .addStringOption((o) => o.setName("option2").setDescription("Second option").setRequired(true))
  .addStringOption((o) => o.setName("option3").setDescription("Third option").setRequired(false))
  .addStringOption((o) => o.setName("option4").setDescription("Fourth option").setRequired(false))
  .addStringOption((o) => o.setName("option5").setDescription("Fifth option").setRequired(false));

export async function execute(interaction: ChatInputCommandInteraction) {
  const question = interaction.options.getString("question", true);
  const options = [1, 2, 3, 4, 5]
    .map((n) => interaction.options.getString(`option${n}`))
    .filter((o): o is string => o !== null);

  const embed = new EmbedBuilder()
    .setColor(0xfee75c)
    .setTitle(`📊 ${question}`)
    .setDescription(options.map((o, i) => `${NUMBER_EMOJIS[i]} ${o}`).join("\n"))
    .setFooter({ text: `Poll by ${interaction.user.tag}` })
    .setTimestamp();

  const msg = await interaction.reply({ embeds: [embed], fetchReply: true });

  for (let i = 0; i < options.length; i++) {
    await msg.react(NUMBER_EMOJIS[i]);
  }
}
