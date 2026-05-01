#!/bin/bash

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${GREEN}=== Telegram Beauty Bot Setup ===${NC}\n"

# Check if .env exists
if [ ! -f .env ]; then
    echo -e "${YELLOW}Creating .env file from .env.example...${NC}"
    cp .env.example .env
    echo -e "${GREEN}✓ .env file created${NC}"
    echo -e "${YELLOW}⚠ Please update DATABASE_URL and ADMIN_WHITELIST in .env${NC}\n"
else
    echo -e "${GREEN}✓ .env file already exists${NC}\n"
fi

# Install dependencies
echo -e "${YELLOW}Installing dependencies...${NC}"
npm install
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Dependencies installed${NC}\n"
else
    echo -e "${RED}✗ Failed to install dependencies${NC}"
    exit 1
fi

# Generate Prisma client
echo -e "${YELLOW}Generating Prisma client...${NC}"
npx prisma generate
if [ $? -eq 0 ]; then
    echo -e "${GREEN}✓ Prisma client generated${NC}\n"
else
    echo -e "${RED}✗ Failed to generate Prisma client${NC}"
    exit 1
fi

# Ask about database migration
echo -e "${YELLOW}Do you want to run database migrations? (y/n)${NC}"
read -r response
if [[ "$response" =~ ^([yY][eE][sS]|[yY])$ ]]; then
    echo -e "${YELLOW}Running database migrations...${NC}"
    npx prisma migrate dev --name init
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ Database migrations completed${NC}\n"

        # Ask about seeding
        echo -e "${YELLOW}Do you want to seed the database with sample services? (y/n)${NC}"
        read -r seed_response
        if [[ "$seed_response" =~ ^([yY][eE][sS]|[yY])$ ]]; then
            echo -e "${YELLOW}Seeding database...${NC}"
            npx ts-node prisma/seed.ts
            if [ $? -eq 0 ]; then
                echo -e "${GREEN}✓ Database seeded${NC}\n"
            else
                echo -e "${RED}✗ Failed to seed database${NC}"
            fi
        fi
    else
        echo -e "${RED}✗ Failed to run migrations${NC}"
        echo -e "${YELLOW}Make sure your DATABASE_URL is correct in .env${NC}"
    fi
fi

echo -e "\n${GREEN}=== Setup Complete ===${NC}"
echo -e "\nTo start the application:"
echo -e "  ${YELLOW}npm run start:dev${NC}  (development mode with hot reload)"
echo -e "  ${YELLOW}npm run start:prod${NC} (production mode)\n"
echo -e "Bot tokens configured:"
echo -e "  Client Bot: ${GREEN}7940727087:AAH15FRVPevCgn2SSczD0T7yS8W4RWqxPPs${NC}"
echo -e "  Admin Bot:  ${GREEN}8249150040:AAFFiV9Q2-zx2Sa1kyVn5yyGhoxuLWKYyJY${NC}\n"
