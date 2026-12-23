import type { TemplateCategory } from "../../src/editorRuntimePart/runtimeToHostProtocol.ts";

/** The templates of sample-app-react, i.e. the ones registered by rtb-mantine (`RuntimeBrowserMantine.tsx`) */
export const RTB_MANTINE_TEMPLATE_CATEGORIES: TemplateCategory[] = [
    {
        categoryId: "button", label: "Button1", templates: [
            { templateShortId: "Button_Basic", label: "Button_Basic" },
            { templateShortId: "Button_Gradient", label: "With gradient" },
            { templateShortId: "Buttons_Variants", label: "Buttons_Variants" },
            { templateShortId: "Button_Filled", label: "Filled" },
            { templateShortId: "Button_Light", label: "Light" },
            { templateShortId: "Button_Outline", label: "Outline" },
            { templateShortId: "Button_Subtle", label: "Subtle" },
            { templateShortId: "Button_Default", label: "Default" },
            { templateShortId: "Button_WithIcon", label: "With icon" },
            { templateShortId: "Button_Loading", label: "Loading" },
            { templateShortId: "Button_Group", label: "Group" },
        ],
    },
    {
        categoryId: "checkbox", label: "Checkbox1", templates: [
            { templateShortId: "Checkbox_Basic", label: "Checkbox" },
            { templateShortId: "Checkbox_Indeterminate", label: "Indeterminate" },
            { templateShortId: "Checkbox_Card", label: "Card" },
        ],
    },
    {
        categoryId: "radio", label: "Radio", templates: [
            { templateShortId: "Radio_Basic", label: "Radio" },
            { templateShortId: "Radio_Group", label: "Group" },
        ],
    },
    {
        categoryId: "switch", label: "Switch", templates: [
            { templateShortId: "Switch_Basic", label: "Switch" },
            { templateShortId: "Switch_WithLabels", label: "With labels" },
        ],
    },
    {
        categoryId: "input", label: "Input", templates: [
            { templateShortId: "Input_Text", label: "Text" },
            { templateShortId: "Input_WithLabel", label: "With label" },
        ],
    },
    {
        categoryId: "slider", label: "Slider", templates: [
            { templateShortId: "Slider_Basic", label: "Slider" },
            { templateShortId: "Slider_WithMarks", label: "With marks" },
        ],
    },
    {
        categoryId: "chip", label: "Chip", templates: [
            { templateShortId: "Chip_Basic", label: "Chip" },
            { templateShortId: "Chip_Outline", label: "Outline" },
        ],
    },
    {
        categoryId: "rating", label: "Rating", templates: [
            { templateShortId: "Rating_Stars", label: "Stars" },
            { templateShortId: "Rating_CustomSymbol", label: "Custom symbol" },
        ],
    },
];
