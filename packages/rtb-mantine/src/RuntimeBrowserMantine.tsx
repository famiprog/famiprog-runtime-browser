import { RuntimeBrowserReact } from "@famiprog/rtb-react";
import { MantineProvider } from '@mantine/core';
import { ReactNode } from "react";
import {
    Button_Basic, Button_Default, Button_Filled, Button_Gradient, Button_Group, Button_Light, Button_Loading, Button_Outline, Button_Subtle, Button_WithIcon,
    Buttons_Variants,
} from './ButtonExamples.tsx';
import { Checkbox_Basic, Checkbox_Card, Checkbox_Indeterminate } from './CheckboxExamples.tsx';
import { Radio_Basic, Radio_Group } from './RadioExamples.tsx';
import { Switch_Basic, Switch_WithLabels } from './SwitchExamples.tsx';
import { Input_Text, Input_WithLabel } from './InputExamples.tsx';
import { Slider_Basic, Slider_WithMarks } from './SliderExamples.tsx';
import { Chip_Basic, Chip_Outline } from './ChipExamples.tsx';
import { Rating_CustomSymbol, Rating_Stars } from './RatingExamples.tsx';
import { buttonComponentDescriptor } from './buttonComponentDescriptor.ts';

export class RuntimeBrowserMantine {
    static {
        const OldRootComponent = RuntimeBrowserReact.rootComponent;
        RuntimeBrowserReact.rootComponent = ({ children }: { children: ReactNode }) => <OldRootComponent>
            <MantineProvider>{children}</MantineProvider>
        </OldRootComponent>
    }
}

const CATEG_BUTTON = "button";
const CATEG_CHECKBOX = "checkbox";
const CATEG_RADIO = "radio";
const CATEG_SWITCH = "switch";
const CATEG_INPUT = "input";
const CATEG_SLIDER = "slider";
const CATEG_CHIP = "chip";
const CATEG_RATING = "rating";

RuntimeBrowserReact.addTemplateCategory(CATEG_BUTTON, "Button1");
RuntimeBrowserReact.addTemplateCategory(CATEG_CHECKBOX, "Checkbox1");
RuntimeBrowserReact.addTemplateCategory(CATEG_RADIO, "Radio");
RuntimeBrowserReact.addTemplateCategory(CATEG_SWITCH, "Switch");
RuntimeBrowserReact.addTemplateCategory(CATEG_INPUT, "Input");
RuntimeBrowserReact.addTemplateCategory(CATEG_SLIDER, "Slider");
RuntimeBrowserReact.addTemplateCategory(CATEG_CHIP, "Chip");
RuntimeBrowserReact.addTemplateCategory(CATEG_RATING, "Rating");

RuntimeBrowserReact.addTemplate(CATEG_BUTTON, Button_Basic);
RuntimeBrowserReact.addTemplate(CATEG_BUTTON, Button_Gradient, "With gradient");
RuntimeBrowserReact.addTemplate(CATEG_BUTTON, Buttons_Variants);
RuntimeBrowserReact.addTemplate(CATEG_BUTTON, Button_Filled, "Filled");
RuntimeBrowserReact.addTemplate(CATEG_BUTTON, Button_Light, "Light");
RuntimeBrowserReact.addTemplate(CATEG_BUTTON, Button_Outline, "Outline");
RuntimeBrowserReact.addTemplate(CATEG_BUTTON, Button_Subtle, "Subtle");
RuntimeBrowserReact.addTemplate(CATEG_BUTTON, Button_Default, "Default");
RuntimeBrowserReact.addTemplate(CATEG_BUTTON, Button_WithIcon, "With icon");
RuntimeBrowserReact.addTemplate(CATEG_BUTTON, Button_Loading, "Loading");
RuntimeBrowserReact.addTemplate(CATEG_BUTTON, Button_Group, "Group");

RuntimeBrowserReact.addTemplate(CATEG_CHECKBOX, Checkbox_Basic, "Checkbox");
RuntimeBrowserReact.addTemplate(CATEG_CHECKBOX, Checkbox_Indeterminate, "Indeterminate");
RuntimeBrowserReact.addTemplate(CATEG_CHECKBOX, Checkbox_Card, "Card");

RuntimeBrowserReact.addTemplate(CATEG_RADIO, Radio_Basic, "Radio");
RuntimeBrowserReact.addTemplate(CATEG_RADIO, Radio_Group, "Group");

RuntimeBrowserReact.addTemplate(CATEG_SWITCH, Switch_Basic, "Switch");
RuntimeBrowserReact.addTemplate(CATEG_SWITCH, Switch_WithLabels, "With labels");

RuntimeBrowserReact.addTemplate(CATEG_INPUT, Input_Text, "Text");
RuntimeBrowserReact.addTemplate(CATEG_INPUT, Input_WithLabel, "With label");

RuntimeBrowserReact.addTemplate(CATEG_SLIDER, Slider_Basic, "Slider");
RuntimeBrowserReact.addTemplate(CATEG_SLIDER, Slider_WithMarks, "With marks");

RuntimeBrowserReact.addTemplate(CATEG_CHIP, Chip_Basic, "Chip");
RuntimeBrowserReact.addTemplate(CATEG_CHIP, Chip_Outline, "Outline");

RuntimeBrowserReact.addTemplate(CATEG_RATING, Rating_Stars, "Stars");
RuntimeBrowserReact.addTemplate(CATEG_RATING, Rating_CustomSymbol, "Custom symbol");

RuntimeBrowserReact.addComponentDescriptor(buttonComponentDescriptor);
