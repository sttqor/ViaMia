module.exports = [
  // панель брони — плавающая стеклянная капсула (как в iOS 26); высота над краем та же: 8 + 48 + 8 + 8
  [`style={{ position: "absolute", left: 0, right: 0, bottom: 0, overflow: "hidden", borderTopWidth: 1, borderColor: c.line }}`,
   `style={{ position: "absolute", left: 12, right: 12, bottom: 8 + insets.bottom, overflow: "hidden", borderRadius: 32, borderWidth: 0.5, borderColor: c.glassLens }}`],
  [`<View style={{ backgroundColor: c.glass, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12 + insets.bottom }}>`,
   `<View style={{ backgroundColor: c.glass, flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 20, paddingRight: 8, paddingVertical: 8 }}>`],
  [`<Text style={{ ...FONT.ui, fontSize: 11, color: c.muted }}>{t("common.from")}</Text>`, `<Text style={{ ...FONT.ui, fontSize: 13, color: c.muted }}>{t("common.from")}</Text>`],
];
