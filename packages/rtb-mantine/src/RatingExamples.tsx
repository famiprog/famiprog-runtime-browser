"@keepSource";

import { Rating } from '@mantine/core';
import { HeartIcon } from '@phosphor-icons/react';

export function Rating_Stars() {
    return <Rating defaultValue={3} />
}

export function Rating_CustomSymbol() {
    return <Rating
        defaultValue={2}
        emptySymbol={<HeartIcon />}
        fullSymbol={<HeartIcon weight="fill" color="red" />}
    />
}
