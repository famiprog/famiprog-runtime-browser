"@keepSource";

import { Slider } from '@mantine/core';

export function Slider_Basic() {
    return <Slider defaultValue={40} w={160} />
}

export function Slider_WithMarks() {
    return <Slider defaultValue={50} w={160} marks={[{ value: 20 }, { value: 50 }, { value: 80 }]} />
}
