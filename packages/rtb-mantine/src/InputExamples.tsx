"@keepSource";

import { TextInput } from '@mantine/core';

export function Input_Text() {
    return <TextInput placeholder="Text" w={160} />
}

export function Input_WithLabel() {
    return <TextInput label="Label" placeholder="Text" w={160} />
}
