package main

import "log"

func main() {
	DB = InitDB()
	MakeTables()
	err := fillData(DB)
	if err != nil {
		log.Fatalf("Error inserting test data: %v", err)
	}
}
