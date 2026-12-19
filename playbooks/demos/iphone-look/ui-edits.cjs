module.exports = [
  [`// кнопка 48 / радиус 14 (.cta): основная — терракота, вторичная — белая с рамкой`, `// кнопка-капсула 48 (.cta), как в iOS: основная — терракота, вторичная — серая заливка`],
  [`        borderRadius: RADIUS.btn,
        flexDirection: "row",`, `        borderRadius: H.btn / 2,
        flexDirection: "row",`],
  [`        backgroundColor: secondary ? c.card : c.accent,
        borderWidth: secondary ? 1.5 : 0,
        borderColor: c.line,
        opacity: disabled ? 0.5 : 1,
        ...(secondary ? null : { shadowColor: c.accent, shadowOpacity: 0.28, shadowRadius: 8, shadowOffset: { width: 0, height: 6 } }),`, `        backgroundColor: secondary ? c.fill : c.accent,
        opacity: disabled ? 0.5 : 1,`],
  [`<Ticker value={title} style={{ ...FONT.heavy, fontSize: 15, color: secondary ? c.ink : c.onDark }} />`, `<Ticker value={title} style={{ ...FONT.bold, fontSize: 17, color: secondary ? c.ink : c.onDark }} />`],
  [`<Text style={{ ...FONT.heavy, fontSize: 15, color: secondary ? c.ink : c.onDark }}>{title}</Text>`, `<Text style={{ ...FONT.bold, fontSize: 17, color: secondary ? c.ink : c.onDark }}>{title}</Text>`],
  [`<View style={{ borderRadius: RADIUS.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.card, overflow: "hidden" }}>
      <Pressable onPress={onPress}>`, `<View style={{ borderRadius: 22, backgroundColor: c.card, shadowColor: c.shadow, shadowOpacity: c.dark ? 0.35 : 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 }}>
      <View style={{ borderRadius: 22, overflow: "hidden" }}>
      <Pressable onPress={onPress}>`],
  [`paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.chip, backgroundColor: c.card }}>
          <Text style={{ ...FONT.heavy, fontSize: 11, color: c.ink }}>{e.badge}</Text>`, `paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.chip, backgroundColor: c.glass }}>
          <Text style={{ ...FONT.bold, fontSize: 12, color: c.ink }}>{e.badge}</Text>`],
  [`<Text style={{ ...FONT.bold, fontSize: 11, letterSpacing: 0.22, color: c.muted, marginBottom: 4 }}>`, `<Text style={{ ...FONT.ui, fontSize: 13, color: c.muted, marginBottom: 2 }}>`],
  [`<Text style={{ ...FONT.heavy, fontSize: 15, lineHeight: 19.5, color: c.ink, marginBottom: 8 }}>{e.title}</Text>`, `<Text style={{ ...FONT.bold, fontSize: 17, lineHeight: 22, letterSpacing: -0.2, color: c.ink, marginBottom: 8 }}>{e.title}</Text>`],
  [`<Text style={{ ...FONT.heavy, fontSize: 15, color: c.ink }}>{priceText(e, t, money)}</Text>`, `<Text style={{ ...FONT.bold, fontSize: 17, color: c.ink }}>{priceText(e, t, money)}</Text>`],
  [`borderRadius: RADIUS.chip, borderWidth: 1.5, borderColor: inRoute ? c.solid : c.line, backgroundColor: inRoute ? c.solid : c.card,`, `borderRadius: RADIUS.chip, backgroundColor: inRoute ? c.solid : c.fill,`],
  [`<Ticker value={t(inRoute ? "card.inRoute" : "card.addRoute")} style={{ ...FONT.bold, fontSize: 13, color: inRoute ? c.onSolid : c.ink }} />`, `<Ticker value={t(inRoute ? "card.inRoute" : "card.addRoute")} style={{ ...FONT.bold, fontSize: 15, color: inRoute ? c.onSolid : c.ink }} />`],
  [`style={{ flex: 1.2, height: 44, borderRadius: RADIUS.btn, backgroundColor: c.accent, alignItems: "center", justifyContent: "center", shadowColor: c.accent, shadowOpacity: 0.28, shadowRadius: 8, shadowOffset: { width: 0, height: 6 } }}`, `style={{ flex: 1.2, height: 44, borderRadius: 22, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}`],
  [`<Text style={{ ...FONT.heavy, fontSize: 13, color: c.onDark }}>{t("common.details")}</Text>
          </PressScale>
        </View>
      </View>
    </View>`, `<Text style={{ ...FONT.bold, fontSize: 15, color: c.onDark }}>{t("common.details")}</Text>
          </PressScale>
        </View>
      </View>
      </View>
    </View>`],
  [`hitSlop={6}
      style={{ width: H.iconBtn, height: H.iconBtn, borderRadius: H.iconBtn / 2, alignItems: "center", justifyContent: "center", backgroundColor: c.card, borderWidth: 1, borderColor: c.line }}`, `hitSlop={6}
      style={{ width: H.iconBtn, height: H.iconBtn, borderRadius: H.iconBtn / 2, alignItems: "center", justifyContent: "center", backgroundColor: c.fill }}`],
  [`backgroundColor: c.card, borderWidth: 1, borderColor: c.line, transform: [{ scale: pressed ? 0.9 : 1 }] })}`, `backgroundColor: c.glass, borderWidth: 0.5, borderColor: c.glassLens, shadowColor: "#000", shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, transform: [{ scale: pressed ? 0.9 : 1 }] })}`],
  [`// круглая кнопка 44: белая с тонкой рамкой`, `// круглая кнопка 44: серая заливка, как в iOS`],
];
