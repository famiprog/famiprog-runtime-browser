import { Stack } from "@mantine/core";
import { Group } from "@mantine/core";
import { Button } from "@mantine/core";
import { Paper } from "@mantine/core";

export default function () {
    return <Paper>
        <Group>
            <Stack>
                <Button>Hello</Button>
                <Button>Hello</Button>
            </Stack>
        </Group>
    </Paper>
}