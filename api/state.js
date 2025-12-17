const { PrismaClient } = require('@prisma/client');

let prisma;
if (process.env.NODE_ENV === 'production') {
    prisma = new PrismaClient();
} else {
    if (!global.prisma) {
        global.prisma = new PrismaClient();
    }
    prisma = global.prisma;
}

export default async function handler(req, res) {
    try {
        if (req.method === 'GET') {
            let state = await prisma.wheelState.findUnique({
                where: { id: 1 },
            });

            // If doesn't exist, create default
            if (!state) {
                state = await prisma.wheelState.create({
                    data: {
                        id: 1,
                        names: ['Alice', 'Bob', 'Charlie', 'David', 'Eve', 'Frank'],
                        selectedNames: [],
                        history: [],
                        allowRepeat: false
                    }
                });
            }

            return res.status(200).json(state);
        } else if (req.method === 'POST') {
            const { names, selectedNames, history, allowRepeat } = req.body;

            const updatedState = await prisma.wheelState.upsert({
                where: { id: 1 },
                update: {
                    names,
                    selectedNames,
                    history,
                    allowRepeat
                },
                create: {
                    id: 1,
                    names,
                    selectedNames,
                    history,
                    allowRepeat
                }
            });

            return res.status(200).json(updatedState);
        } else {
            res.setHeader('Allow', ['GET', 'POST']);
            res.status(405).end(`Method ${req.method} Not Allowed`);
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal Server Error', details: error.message });
    }
}
