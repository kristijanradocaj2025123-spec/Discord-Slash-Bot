import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  InteractionContextType,
  ApplicationIntegrationType,
} from "discord.js";

export const data = new SlashCommandBuilder()
  .setName("t")
  .setDescription("Prevedi tekst na drugi jezik")
  .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
  .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
  .addStringOption((o) =>
    o.setName("tekst").setDescription("Tekst za prevesti").setRequired(true)
  )
  .addStringOption((o) =>
    o
      .setName("jezik")
      .setDescription("Ciljni jezik (en, hr, de, fr, tr...) — default: en")
      .setRequired(false)
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const text = interaction.options.getString("tekst", true);
  const to = (interaction.options.getString("jezik") ?? "en").toLowerCase().trim();

  await interaction.deferReply();

  try {
    const translated = await translate(text, to);
    await interaction.editReply(`🌍 ${translated}`);
  } catch (err) {
    await interaction.editReply("❌ Prijevod nije uspio. Provjeri kod jezika (npr. `en`, `hr`, `de`, `fr`).");
  }
}

export async function translate(text: string, to: string): Promise<string> {
  const url =
    `https://translate.googleapis.com/translate_a/single` +
    `?client=gtx&sl=auto&tl=${encodeURIComponent(to)}&dt=t&q=${encodeURIComponent(text)}`;

  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
  });

  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  // Response shape: [[[translatedChunk, original], ...], ...]
  const data = await res.json() as unknown[][][];
  const result = (data[0] ?? [])
    .map((chunk) => (Array.isArray(chunk) ? chunk[0] : ""))
    .join("");

  if (!result) throw new Error("Empty translation");
  return result;
}
